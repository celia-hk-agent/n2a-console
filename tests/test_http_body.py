"""Rejected-body transport tests requiring only Python's standard library."""

from http.client import HTTPMessage
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import socket
import sys
import threading
import time
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "n2a"))
from n2a_studio.http_body import discard_unread_body


class DeniedHandler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        discard_unread_body(self, max_bytes=1024 * 1024, timeout_sec=0.1)
        body = b"forbidden"
        self.send_response(403)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class BodyTransportTests(unittest.TestCase):
    def setUp(self):
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), DeniedHandler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def test_large_denied_post_returns_complete_http_error(self):
        request = Request(
            f"http://127.0.0.1:{self.server.server_port}/", data=b"x" * 1024 * 1024
        )
        with self.assertRaises(HTTPError) as error:
            urlopen(request, timeout=2)
        self.addCleanup(error.exception.close)
        self.assertEqual(error.exception.code, 403)
        self.assertEqual(error.exception.read(), b"forbidden")

    def test_partial_body_cannot_hold_denial_open(self):
        with socket.create_connection(
            ("127.0.0.1", self.server.server_port), timeout=2
        ) as client:
            request = (
                f"POST / HTTP/1.0\r\nHost: 127.0.0.1:{self.server.server_port}\r\n"
                "Content-Length: 1048576\r\n\r\nx"
            ).encode()
            started = time.monotonic()
            client.sendall(request)
            response = b""
            while chunk := client.recv(4096):
                response += chunk
            self.assertIn(b"403 Forbidden", response)
            self.assertTrue(response.endswith(b"forbidden"))
            self.assertLess(time.monotonic() - started, 1.5)


class BodyFramingTests(unittest.TestCase):
    def handler(self, headers):
        message = HTTPMessage()
        for key, value in headers:
            message.add_header(key, value)
        connection = Mock()
        connection.gettimeout.return_value = 7
        return SimpleNamespace(
            headers=message, connection=connection, rfile=Mock(), close_connection=False
        )

    def test_unknown_ambiguous_or_excessive_framing_is_not_read(self):
        cases = [
            [],
            [("Content-Length", "bad")],
            [("Content-Length", "-1")],
            [("Content-Length", "0")],
            [("Content-Length", "11")],
            [("Content-Length", "1"), ("Content-Length", "2")],
            [("Content-Length", "1"), ("Transfer-Encoding", "chunked")],
        ]
        for headers in cases:
            with self.subTest(headers=headers):
                handler = self.handler(headers)
                discard_unread_body(handler, max_bytes=10)
                handler.rfile.read1.assert_not_called()
                handler.connection.gettimeout.assert_not_called()
                self.assertTrue(handler.close_connection)

    def test_progress_cannot_extend_total_deadline(self):
        handler = self.handler([("Content-Length", "10")])
        handler.rfile.read1.return_value = b"x"
        with patch("n2a_studio.http_body.monotonic", side_effect=[0, 0, 0.06, 0.12]):
            discard_unread_body(handler, max_bytes=10, timeout_sec=0.1)
        self.assertEqual(handler.rfile.read1.call_count, 2)
        handler.connection.settimeout.assert_called_with(7)

    def test_socket_timeout_preserves_denial_and_restores_timeout(self):
        handler = self.handler([("Content-Length", "10")])
        handler.rfile.read1.side_effect = TimeoutError("partial upload")
        discard_unread_body(handler, max_bytes=10)
        handler.connection.settimeout.assert_called_with(7)
        self.assertTrue(handler.close_connection)

    def test_eof_stops_cleanup(self):
        handler = self.handler([("Content-Length", "10")])
        handler.rfile.read1.return_value = b""
        discard_unread_body(handler, max_bytes=10)
        handler.rfile.read1.assert_called_once()
        handler.connection.settimeout.assert_called_with(7)


if __name__ == "__main__":
    unittest.main()
