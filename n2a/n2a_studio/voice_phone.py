"""Local-only human browser phone; public server exposes signed Twilio callbacks only."""
from copy import deepcopy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hmac
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import threading
import time
from urllib.parse import parse_qs
from urllib.request import urlopen, Request

TERMINAL = {'completed', 'busy', 'no-answer', 'failed', 'canceled'}
ACTIVE = {'preparing', 'connecting', 'ringing', 'in-progress', 'ending'}


from n2a_service.public import hong_kong_number


def private_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temporary = path.with_suffix('.tmp')
    temporary.touch(mode=0o600, exist_ok=True)
    temporary.chmod(0o600)
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2))
    temporary.replace(path)
    path.chmod(0o600)


class VoicePhone:
    def __init__(self, directory, callback_port=3211):
        self.directory = Path(directory)
        self.directory.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.directory.chmod(0o700)
        self.config_path = self.directory/'config.json'
        self.calls_path = self.directory/'calls.json'
        self.config = json.loads(self.config_path.read_text()) if self.config_path.exists() else {}
        self.calls = json.loads(self.calls_path.read_text()) if self.calls_path.exists() else {}
        self.local_key = secrets.token_urlsafe(32)
        self.lock = threading.RLock()
        self.setup_lock = threading.RLock()
        self.callback_port = callback_port
        self.tunnel = None
        self.server = None
        self.stop = threading.Event()
        self.last_error = ''
        self.callback_ready = False
        self.last_callback_check = 0
        # A restarted browser cannot resume a microphone. Reconcile old calls,
        # rather than silently discarding a potentially billable connection.
        self.config.pop('publicUrl', None)
        obsolete = [self.config.pop(key, None) for key in ('allowedTargets', 'agentTargets')]
        if any(value is not None for value in obsolete):self.save()
        from .agent_phone import AgentPhone
        self.agent=AgentPhone(self)

    def client(self):
        from twilio.rest import Client
        from twilio.http.http_client import TwilioHttpClient
        return Client(self.config['accountSid'], self.config['authToken'], http_client=TwilioHttpClient(timeout=12))

    def save(self):
        private_json(self.config_path, self.config)
        private_json(self.calls_path, self.calls)

    def authorize(self, key):
        if not key or not hmac.compare_digest(key, self.local_key):
            raise PermissionError('真实电话仅供本机控制台使用，请用 localhost 打开页面。')

    def status(self, owner):
        with self.lock:
            config = self.config
            return {'configured': bool(config.get('apiKeySid') and config.get('appSid')),
                    'ready': bool(self.callback_ready and config.get('publicUrl') and config.get('fromNumber') and config.get('appSid')),
                    'accountSid': config.get('accountSid', ''), 'accountType': config.get('accountType', ''),
                    'fromNumber': config.get('fromNumber', ''), 'publicUrl': config.get('publicUrl', ''),
                    'lastError': self.last_error,
                    'calls': [self.public(c) for c in list(self.calls.values())[-50:] if c['owner'] == owner]}

    @staticmethod
    def public(call):
        return {k: deepcopy(v) for k, v in call.items() if k not in {'owner', 'identity'}}

    def owned(self, owner, cid):
        call = self.calls.get(cid)
        if not call or call['owner'] != owner:
            raise PermissionError('这通电话不属于当前浏览器。')
        return call

    def start_server(self):
        phone = self
        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *_): pass
            def do_GET(self):
                if self.path != '/health': self.send_error(404); return
                self.send_response(200); self.end_headers(); self.wfile.write(b'OK')
            def do_POST(self):
                try:
                    size = int(self.headers.get('Content-Length', 0))
                    if (self.path.split('?')[0] not in {'/twilio/voice', '/twilio/status'} and not self.path.startswith('/twilio/agent/')) or not 0 < size <= 32768:
                        raise ValueError('Invalid callback')
                    fields = parse_qs(self.rfile.read(size).decode(), keep_blank_values=True)
                    if any(len(v) != 1 for v in fields.values()): raise ValueError('Duplicate callback fields')
                    params = {k:v[0] for k,v in fields.items()}
                    body = phone.callback(self.path, params, self.headers.get('X-Twilio-Signature', ''))
                    self.send_response(200); self.send_header('Content-Type', 'text/xml; charset=utf-8')
                    self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
                except PermissionError:
                    self.send_error(403)
                except Exception:
                    self.send_error(400)  # Never return provider credentials or request bodies.
        self.server = ThreadingHTTPServer(('127.0.0.1', self.callback_port), Handler)
        self.server.daemon_threads = True
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        threading.Thread(target=self.watchdog, daemon=True).start()
        if self.config.get('apiKeySid'):
            def resume():
                try:
                    for cid, call in list(self.calls.items()):
                        if call['status'] in ACTIVE: self.end(call['owner'], cid)
                    self.start_tunnel()
                except Exception: self.last_error = '电话连接尚未恢复，请检查本机 infra 电话服务并重新连接。'
            threading.Thread(target=resume, daemon=True).start()

    def start_tunnel(self):
        with self.setup_lock:
            fixed=os.environ.get('N2A_VOICE_PUBLIC_URL','').rstrip('/')
            if fixed:
                from urllib.parse import urlsplit
                parsed=urlsplit(fixed)
                if parsed.scheme!='https' or not parsed.netloc or parsed.query or parsed.fragment:
                    raise ValueError('N2A_VOICE_PUBLIC_URL requires HTTPS')
                if not self.tunnel_healthy(fixed):
                    self.callback_ready=False
                    self.last_error='电话公网回调入口暂时不可用。'
                    raise ValueError(self.last_error)
                if self.config.get('appSid') and self.config.get('publicUrl')!=fixed:
                    self.client().applications(self.config['appSid']).update(voice_url=fixed+'/twilio/voice',voice_method='POST')
                with self.lock:
                    self.config['publicUrl']=fixed;self.callback_ready=True
                    self.last_callback_check=time.time();self.last_error='';self.save()
                return fixed
            return self._start_tunnel()

    def ensure_callbacks(self):
        """Check the public route before spending money; never redial a failed call."""
        with self.setup_lock:
            if not all(self.config.get(k) for k in ['accountSid','authToken','appSid','fromNumber']):
                raise ValueError('本机电话服务尚未配置完成。')
            url=self.config.get('publicUrl')
            healthy=bool(url and self.tunnel_healthy(url))
            self.last_callback_check=time.time();self.callback_ready=healthy
            if healthy:
                self.last_error=''
                return url
            # Changing the hostname invalidates callbacks for an existing carrier leg.
            with self.lock:
                if any(c['status'] in ACTIVE and c.get('parentSid') for c in self.calls.values()):
                    self.last_error='电话回调入口暂时不可用，请结束当前线路后重试。'
                    raise ValueError(self.last_error)
            return self.start_tunnel()

    def _start_tunnel(self):
        if self.tunnel and self.tunnel.poll() is None and self.config.get('publicUrl'):
            if self.tunnel_healthy(self.config['publicUrl']):
                self.callback_ready=True;self.last_callback_check=time.time()
                return self.config['publicUrl']
        self.callback_ready=False;self.last_callback_check=time.time()
        if self.tunnel and self.tunnel.poll() is None:
            self.tunnel.terminate()
            try:self.tunnel.wait(timeout=3)
            except subprocess.TimeoutExpired:self.tunnel.kill()
        with self.lock:
            self.config.pop('publicUrl',None);self.save()
        binary = shutil.which('cloudflared')
        if not binary: raise ValueError('需要安装 cloudflared 以提供 Twilio 专用回调入口。')
        log_path = self.directory/'tunnel.log'
        with log_path.open('w') as output:
            log_path.chmod(0o600)
            self.tunnel = subprocess.Popen([binary, 'tunnel', '--no-autoupdate', '--protocol', 'http2', '--edge-ip-version', '4', '--url', f'http://127.0.0.1:{self.callback_port}'],
                stdout=output, stderr=subprocess.STDOUT)
        deadline = time.monotonic()+25
        while time.monotonic() < deadline:
            match = re.search(r'https://[a-z0-9-]+\.trycloudflare\.com', log_path.read_text())
            if match and 'Registered tunnel connection' in log_path.read_text() and self.tunnel_healthy(match[0]):
                url = match[0]
                if self.config.get('appSid'):
                    self.client().applications(self.config['appSid']).update(voice_url=url+'/twilio/voice', voice_method='POST')
                with self.lock:
                    self.config['publicUrl'] = url; self.last_error = ''; self.save()
                    self.callback_ready=True;self.last_callback_check=time.time()
                return url
            if self.tunnel.poll() is not None: break
            time.sleep(.1)
        self.last_error='电话专用回调尚未连通，请检查网络后重新连接。'
        raise ValueError(self.last_error)

    @staticmethod
    def tunnel_healthy(url):
        try:
            with urlopen(Request(url+'/health',headers={'User-Agent':'N2A-Voice-Health/1.0','Accept':'text/plain'}),timeout=8) as response:
                return response.status==200 and response.read(16)==b'OK'
        except Exception:return False

    def configure(self, params):
        with self.setup_lock:
            return self._configure(params)

    def _configure(self, params):
        from twilio.rest import Client
        from twilio.http.http_client import TwilioHttpClient
        sid, token = str(params.get('accountSid', '')).strip(), str(params.get('authToken', '')).strip()
        if not re.fullmatch(r'AC[a-fA-F0-9]{32}', sid) or not re.fullmatch(r'[a-fA-F0-9]{32}', token):
            raise ValueError('请填写有效的 Account SID 和 Auth Token。')
        with self.lock:
            if any(c['status'] in ACTIVE for c in self.calls.values()): raise ValueError('请先挂断当前真实电话。')
        client = Client(sid, token, http_client=TwilioHttpClient(timeout=12))
        try:
            account = client.api.accounts(sid).fetch()
            if account.status != 'active': raise ValueError('Twilio 账户尚未激活。')
            with self.lock:
                if self.config.get('accountSid') != sid:
                    self.config = {}
                self.config.update(accountSid=sid, authToken=token, accountType=account.type)
                self.save()
            if not self.config.get('apiKeySid'):
                key = client.new_keys.create(friendly_name='N2A Browser Phone')
                with self.lock:
                    self.config.update(apiKeySid=key.sid, apiKeySecret=key.secret); self.save()
            if not self.config.get('appSid'):
                app = client.applications.create(friendly_name='N2A Browser Phone', voice_method='POST')
                with self.lock:
                    self.config['appSid'] = app.sid; self.save()
            self.start_tunnel()
        except ValueError: raise
        except Exception: raise ValueError('Twilio 连接失败，请确认账户凭据、状态与 API 权限。') from None
        return {'connected': True}

    def numbers(self):
        if not self.config.get('accountSid'): return []
        try:
            return [{'number': n.phone_number, 'name': n.friendly_name} for n in self.client().incoming_phone_numbers.list(limit=50)
                    if n.capabilities.get('voice')]
        except Exception: raise ValueError('无法读取 Twilio 号码列表，请检查账户连接。') from None

    def select_number(self, number):
        if isinstance(number,str) and number.startswith('+852800'):
            raise ValueError('香港 800 免费号码不支持外呼，请选择支持外呼的 Local Voice 号码。')
        if number not in {n['number'] for n in self.numbers()}: raise ValueError('请选择此 Twilio 账户已购买的 Voice 号码。')
        with self.lock:
            if any(c['status'] in ACTIVE for c in self.calls.values()): raise ValueError('请先挂断当前真实电话。')
            self.config['fromNumber'] = number; self.save()
        return {'selected': number}

    def prepare(self, owner, params):
        with self.setup_lock:
            return self._prepare(owner, params)

    def _prepare(self, owner, params):
        from twilio.jwt.access_token import AccessToken
        from twilio.jwt.access_token.grants import VoiceGrant
        number = hong_kong_number(params.get('number'))
        request = params.get('requestId')
        if not isinstance(request, str) or not re.fullmatch(r'[a-zA-Z0-9_-]{8,100}', request): raise ValueError('Invalid request ID')
        self.ensure_callbacks()
        with self.lock:
            if not self.status(owner)['ready']: raise ValueError('本机电话服务尚未就绪，请检查 infra 电话配置。')
            row = next((c for c in self.calls.values() if c['owner']==owner and c['requestId']==request), None)
            if row and row['number'] != number: raise ValueError('同一拨号请求不能更换号码。')
            if row and row['status'] not in ACTIVE: raise ValueError('此拨号请求已结束，请重新拨号。')
            if not row:
                if any(c['status'] in ACTIVE for c in self.calls.values()): raise ValueError('已有一通真实电话，请先挂断。')
                cid = secrets.token_hex(16)
                row = {'id':cid, 'requestId':request, 'owner':owner, 'identity':'n2a_'+owner[:32], 'number':number,
                       'status':'preparing', 'createdAt':time.time(), 'lastSeen':time.time(), 'sequence':-1}
                self.calls[cid]=row; self.save()
            jwt = AccessToken(self.config['accountSid'], self.config['apiKeySid'], self.config['apiKeySecret'],
                              identity=row['identity'], ttl=600)
            jwt.add_grant(VoiceGrant(outgoing_application_sid=self.config['appSid'], incoming_allow=False))
            return {'callId':row['id'], 'token':jwt.to_jwt(), 'number':number}

    def heartbeat(self, owner, cid):
        with self.lock:
            row=self.owned(owner,cid); row['lastSeen']=time.time()
            return self.public(row)

    def end(self, owner, cid):
        with self.lock:
            row=self.owned(owner,cid)
            if row['status'] in TERMINAL: return self.public(row)
            row['status']='ending';row['endingAttemptAt']=time.time(); self.save()
            parent=row.get('parentSid')
        if parent:
            try: self.client().calls(parent).update(status='completed')
            except Exception:
                self.last_error='正在确认线路挂断，请重试挂断。'
                raise ValueError(self.last_error) from None
        with self.lock:
            row['status']='completed'; row['endedAt']=time.time(); self.save()
            return self.public(row)

    def callback(self, path, params, signature):
        from twilio.request_validator import RequestValidator
        from twilio.twiml.voice_response import VoiceResponse
        with self.lock:
            config=deepcopy(self.config)
        if not config.get('publicUrl') or not RequestValidator(config['authToken']).validate(config['publicUrl']+path,params,signature):
            raise PermissionError('Invalid Twilio signature')
        if path.startswith('/twilio/agent/'):
            return self.agent.callback(path,params)
        response=VoiceResponse()
        if path == '/twilio/voice':
            with self.lock:
                row=self.calls.get(params.get('CallId'))
                if (not row or row['status'] not in ACTIVE or row['status']=='ending'
                        or params.get('From')!='client:'+row['identity']
                        or params.get('AccountSid')!=config['accountSid']
                        or (not row.get('parentSid') and time.time()-row['createdAt']>180)
                        or (row.get('parentSid') and row['parentSid']!=params.get('CallSid'))):
                    response.hangup();return str(response).encode()
                row['parentSid']=params['CallSid']
                if row['status']=='preparing':row['status']='connecting'
                self.save()
                dial=response.dial(caller_id=config['fromNumber'],answer_on_bridge=True,timeout=35,time_limit=600)
                dial.number(row['number'],status_callback=config['publicUrl']+'/twilio/status?callId='+row['id'],
                            status_callback_event='initiated ringing answered completed',status_callback_method='POST')
        else:
            cid=parse_qs(path.partition('?')[2]).get('callId',[''])[0]
            with self.lock:
                row=self.calls.get(cid)
                if not row or params.get('AccountSid')!=config['accountSid'] or params.get('ParentCallSid')!=row.get('parentSid'):
                    raise PermissionError('Call mismatch')
                status=params.get('CallStatus');sequence=int(params.get('SequenceNumber','0'))
                if status not in ACTIVE|TERMINAL|{'initiated','queued'}: raise ValueError('Invalid status')
                if row['status'] not in TERMINAL and row['status']!='ending' and sequence>row['sequence']:
                    row.update(status='connecting' if status in {'initiated','queued'} else status,
                               childSid=params.get('CallSid'),sequence=sequence)
                    if status in TERMINAL:row['endedAt']=time.time()
                    self.save()
        return str(response).encode()

    def watchdog(self):
        while not self.stop.wait(5):
            for cid,row in list(self.calls.items()):
                if row['status'] in ACTIVE and (time.time()-row['lastSeen']>40 or time.time()-row['createdAt']>660 or
                        (row['status']=='ending' and time.time()-row.get('endingAttemptAt',0)>5)):
                    try:self.end(row['owner'],cid)
                    except ValueError:pass
            if self.config.get('appSid') and time.time()-self.last_callback_check>20:
                try:self.ensure_callbacks()
                except Exception:
                    self.callback_ready=False
                    self.last_error='电话回调入口暂时不可用，拨号前将重新检查。'

    def close(self):
        self.stop.set()
        for cid,row in list(self.calls.items()):
            if row['status'] in ACTIVE:
                try:self.end(row['owner'],cid)
                except Exception:pass
        if self.tunnel:
            self.tunnel.terminate()
            try:self.tunnel.wait(timeout=3)
            except subprocess.TimeoutExpired:self.tunnel.kill()
        if self.server:self.server.shutdown();self.server.server_close()
