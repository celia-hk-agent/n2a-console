"""Anonymous browser ownership; the cookie is a bearer credential, never a job ID."""
import hashlib
from http.cookies import CookieError, SimpleCookie
import re
import secrets

COOKIE_NAME = 'n2a_visitor'


def visitor(cookie_header):
    cookies = SimpleCookie()
    try:
        cookies.load(cookie_header or '')
    except CookieError:
        pass
    value = cookies[COOKIE_NAME].value if COOKIE_NAME in cookies else ''
    fresh = not re.fullmatch(r'[a-f0-9]{64}', value)
    if fresh:
        value = secrets.token_hex(32)
    # Persist only a digest. A leaked job record cannot be used as a cookie.
    owner = hashlib.sha256(value.encode()).hexdigest()
    return owner, value if fresh else None


def cookie_header(value, *, secure=False):
    cookies = SimpleCookie()
    cookies[COOKIE_NAME] = value
    cookie = cookies[COOKIE_NAME]
    cookie['path'] = '/'
    cookie['httponly'] = True
    cookie['samesite'] = 'Lax'
    cookie['max-age'] = 365 * 24 * 60 * 60
    if secure:
        cookie['secure'] = True
    return cookie.OutputString()


def public_job(job):
    return {key: value for key, value in job.items() if key != 'ownerId'}
