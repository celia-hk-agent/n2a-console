"""Bounded cleanup of a rejected HTTP request, after authorization has failed."""

from http.server import BaseHTTPRequestHandler
from time import monotonic


def discard_unread_body(
    handler: BaseHTTPRequestHandler, *, max_bytes: int, timeout_sec: float = 0.25
) -> None:
    """Drain one known, bounded body so closing does not reset the error response.

    Call only before a body has been read. Unknown framing and oversized bodies
    are closed without reading. A total deadline also bounds trickling clients.
    """
    handler.close_connection = True
    lengths = handler.headers.get_all("Content-Length", [])
    if len(lengths) != 1 or handler.headers.get("Transfer-Encoding"):
        return
    try:
        remaining = int(lengths[0])
    except ValueError:
        return
    if not 0 < remaining <= max_bytes:
        return
    previous_timeout = handler.connection.gettimeout()
    deadline = monotonic() + timeout_sec
    try:
        while remaining:
            budget = deadline - monotonic()
            if budget <= 0:
                break
            handler.connection.settimeout(budget)
            chunk = handler.rfile.read1(min(remaining, 65536))
            if not chunk:
                break
            remaining -= len(chunk)
    except OSError:
        pass  # A partial or disconnected request must retain its denial outcome.
    finally:
        handler.connection.settimeout(previous_timeout)
