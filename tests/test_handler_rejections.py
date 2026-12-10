"""Real Studio HTTP tests against an explicitly assembled N2A host runtime."""

from copy import deepcopy
import importlib
import json
import os
from pathlib import Path
import queue
import socket
import sys
import tempfile
import threading
import time
from types import SimpleNamespace
import unittest
from unittest.mock import Mock
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from http.server import ThreadingHTTPServer

ROOT = Path(__file__).resolve().parents[1]
RUNTIME = os.environ.get("N2A_TEST_RUNTIME")


class CountingReader:
    def __init__(self, reader):
        self.reader = reader
        self.read_calls = self.cleanup_calls = self.cleanup_bytes = 0

    def read(self, *args, **kwargs):
        self.read_calls += 1
        return self.reader.read(*args, **kwargs)

    def read1(self, *args, **kwargs):
        self.cleanup_calls += 1
        data = self.reader.read1(*args, **kwargs)
        self.cleanup_bytes += len(data)
        return data

    def __getattr__(self, name):
        return getattr(self.reader, name)


@unittest.skipUnless(
    RUNTIME, "Set N2A_TEST_RUNTIME to the assembled release/n2a directory"
)
class HandlerRejectionTests(unittest.TestCase):
    def setUp(self):
        self.assertTrue(Path(RUNTIME).is_dir())
        sys.path.insert(0, RUNTIME)
        sys.path.insert(0, str(ROOT / "n2a"))
        module = importlib.import_module("n2a_studio.__main__")
        self.assertEqual(
            Path(module.__file__).resolve(),
            (ROOT / "n2a/n2a_studio/__main__.py").resolve(),
        )

        class CountedHandler(module.Handler):
            def setup(self):
                super().setup()
                self.rfile = CountingReader(self.rfile)

            def finish(self):
                try:
                    super().finish()
                finally:
                    self.server.receipts.put(
                        (
                            self.rfile.read_calls,
                            self.rfile.cleanup_calls,
                            self.rfile.cleanup_bytes,
                        )
                    )

        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.studio = module.Studio.__new__(module.Studio)
        self.studio.folder = Path(temporary.name) / "studio"
        self.studio.folder.mkdir()
        self.studio.jobs = {
            "existing": {"ownerId": "another-visitor", "status": "running"}
        }
        self.studio.settings = {}
        self.studio.args = SimpleNamespace(max_active_jobs=2)
        self.studio.upload = Mock(wraps=self.studio.upload)
        self.studio.stop = Mock(
            side_effect=AssertionError("Unauthorized business action")
        )
        self.before = deepcopy(self.studio.jobs)
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), CountedHandler)
        self.server.studio = self.studio
        self.server.receipts = queue.Queue()
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def denied_request(self, path, data, headers):
        request = Request(
            f"http://127.0.0.1:{self.server.server_port}/api/studio/{path}",
            data=data,
            headers=headers,
        )
        with self.assertRaises(HTTPError) as error:
            urlopen(request, timeout=2)
        self.addCleanup(error.exception.close)
        self.assertEqual(error.exception.code, 403)
        return json.loads(error.exception.read())

    def assert_unchanged(self):
        self.assertEqual(self.studio.jobs, self.before)
        self.assertEqual(list(self.studio.folder.iterdir()), [])
        self.studio.stop.assert_not_called()

    def test_invalid_origin_returns_403_without_importing_zip_or_mutating_state(self):
        body = b"x" * 1024 * 1024
        result = self.denied_request(
            "uploads",
            body,
            {"Content-Type": "application/zip", "Origin": "https://evil.invalid"},
        )
        self.assertEqual(result["error"], "Same-origin requests only")
        reads, cleanups, discarded = self.server.receipts.get(timeout=2)
        self.assertEqual(reads, 0)
        self.assertGreater(cleanups, 0)
        self.assertEqual(discarded, len(body))
        self.studio.upload.assert_not_called()
        self.assert_unchanged()

    def test_partial_invalid_origin_body_has_a_total_deadline(self):
        with socket.create_connection(
            ("127.0.0.1", self.server.server_port), timeout=2
        ) as client:
            header = (
                f"POST /api/studio/uploads HTTP/1.0\r\nHost: 127.0.0.1:{self.server.server_port}\r\n"
                "Origin: https://evil.invalid\r\nContent-Type: application/zip\r\n"
                "Content-Length: 1048576\r\n\r\nx"
            ).encode()
            started = time.monotonic()
            client.sendall(header)
            response = b""
            while chunk := client.recv(4096):
                response += chunk
            self.assertIn(b"403 Forbidden", response)
            self.assertLess(time.monotonic() - started, 1.5)
        self.studio.upload.assert_not_called()
        self.assert_unchanged()

    def test_late_authorization_denial_does_not_read_json_body_again(self):
        self.denied_request(
            "stop", b'{"jobId":"existing"}', {"Content-Type": "application/json"}
        )
        reads, cleanups, discarded = self.server.receipts.get(timeout=2)
        self.assertEqual((reads, cleanups, discarded), (1, 0, 0))
        self.studio.upload.assert_not_called()
        self.assert_unchanged()

    def test_upload_denial_after_read_does_not_consume_body_twice(self):
        self.studio.upload.side_effect = PermissionError("Upload forbidden")
        result = self.denied_request(
            "uploads", b"zip", {"Content-Type": "application/zip"}
        )
        self.assertEqual(result["error"], "Upload forbidden")
        reads, cleanups, discarded = self.server.receipts.get(timeout=2)
        self.assertEqual((reads, cleanups, discarded), (1, 0, 0))
        self.assert_unchanged()


if __name__ == "__main__":
    unittest.main()
