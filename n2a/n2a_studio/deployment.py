"""Trusted reverse-proxy boundary for the self-hosted Studio."""
import hmac
import os
from urllib.parse import urlsplit


def public_origin():
    value=os.environ.get('N2A_PUBLIC_ORIGIN','').rstrip('/')
    parsed=urlsplit(value)
    if value and (parsed.scheme!='https' or not parsed.netloc or parsed.path or parsed.query or parsed.fragment):
        raise ValueError('N2A_PUBLIC_ORIGIN must be an HTTPS origin')
    return value


def trusted_proxy(handler):
    key=os.environ.get('N2A_PROXY_KEY','')
    return bool(public_origin() and key and handler.client_address[0] in {'127.0.0.1','::1'}
                and hmac.compare_digest(handler.headers.get('X-N2A-Proxy-Key',''),key))
