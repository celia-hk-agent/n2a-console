"""Twilio speech transport. Studio alone owns PSTN credentials.

Service exchanges a private operator mailbox; no harness-specific transport or MCP.
"""
from copy import deepcopy
import secrets
import threading
import time
from urllib.parse import parse_qs


class AgentPhone:
    def __init__(self, phone):
        self.phone=phone
        self.sessions={}
        self.lock=threading.RLock()
        self.cancel_lock=threading.RLock()
        self.canceled=set()

    def force_hangup(self, job_id, service_call_id, owner):
        """Operator hangup bypasses polling and the relay's in-flight command lock."""
        session=self.sessions.get(job_id)
        if not session or session['owner']!=owner:
            raise PermissionError('No owned real phone session')
        with self.cancel_lock:self.canceled.add((job_id,service_call_id))
        with self.phone.lock:
            cid=session['calls'].get(service_call_id)
        if cid:self.phone.end(owner,cid)

    def is_canceled(self, session, call_id):
        with self.cancel_lock:return (session['jobId'],call_id) in self.canceled

    def start(self, job, client_factory):
        owner=job.get('ownerId','')
        session={'jobId':job['id'],'owner':owner,'calls':{},'operations':{},'closed':False,'lastError':''}
        with self.lock:self.sessions[job['id']]=session
        threading.Thread(target=self.follow,args=(session,job,client_factory),daemon=True).start()

    def follow(self, session, job, client_factory):
        while not self.phone.stop.wait(.25):
            if session['closed'] or job.get('stopRequested') or job['status'] not in {'preparing','running'}:break
            try:
                client=client_factory();client.timeout=3
                with self.phone.lock:
                    snapshots=[self.snapshot(self.phone.calls[cid]) for cid in list(session['calls'].values())[-5:]]
                result=client.call('operator.telephony.exchange',{'calls':snapshots})
                if result['phase'] not in {'ready','running','playground'}:break
                for command in result['commands']:
                    self.command(session,command)
                for cid in list(session['calls'].values()):
                    with self.phone.lock:self.phone.calls[cid]['lastSeen']=time.time()
                session['lastError']=''
            except Exception:
                # Never log tokens, phone targets or raw provider bodies.
                session['lastError']='真人电话桥接暂时未连接，正在重试。'
            if time.time()-job['createdAt']/1000>1900:break
        self.close_session(session)

    def close_session(self, session):
        session['closed']=True
        for cid in list(session['calls'].values()):
            try:self.phone.end(session['owner'],cid)
            except Exception:pass

    def close_job(self, job_id):
        session=self.sessions.get(job_id)
        if session:self.close_session(session)

    @staticmethod
    def snapshot(row):
        return {'id':row['serviceCallId'],'status':'ended' if row['status'] in {'completed','busy','failed','no-answer','canceled'} else
                'connected' if row['status']=='in-progress' else 'ringing',
                'carrierStatus':row['status'],'messages':deepcopy(row.get('messages',[])),
                'partial':row.get('partial',''),'operations':deepcopy(row.get('serviceOperations',{})),
                'transport':'twilio-human','transcriptSource':'twilio-speech-recognition',
                'notice':'真人电话 · Twilio 实时转录与语音播报'}

    def command(self, session, command):
        identity=command['id'];service_call_id=command['callId'];operation=command['operation']
        with self.lock:
            if session.get('closed'):return
            if identity in session['operations']:
                cid=session['calls'].get(service_call_id)
                previous=self.phone.calls.get(cid,{}).get('serviceOperations',{}).get(identity,{})
                if operation!='hangup' or previous.get('ok') is not False:return
                if previous.get('retryAfter',0)>time.time():return
            if operation=='dial':
                from .voice_phone import hong_kong_number
                hong_kong_number(command.get('number'))
                cid=secrets.token_hex(16)
                row={'id':cid,'requestId':identity,'owner':session['owner'],'identity':'agent',
                     'number':hong_kong_number(command.get('number')),'status':'preparing','createdAt':time.time(),'lastSeen':time.time(),
                     'source':'agent','serviceCallId':service_call_id,'jobId':session['jobId'],'messages':[],
                     'serviceOperations':{},'partial':'','finalRounds':[],'sequence':-1}
                with self.phone.lock:
                    if any(c['status'] in {'preparing','connecting','ringing','in-progress','ending'} for c in self.phone.calls.values()):return
                    self.phone.calls[cid]=row;session['calls'][service_call_id]=cid;self.phone.save()
                # Mark once before the external write. An uncertain dial is never retried.
                session['operations'][identity]='dispatching'
                try:
                    self.phone.ensure_callbacks()
                    if self.is_canceled(session,service_call_id) or session.get('closed') or row['status'] in {'completed','canceled','ending'}:
                        with self.phone.lock:
                            row['status']='canceled';row['endedAt']=time.time()
                            row['serviceOperations'][identity]={'ok':False,'error':'拨号已取消。'};self.phone.save()
                        return
                    result=self.phone.client().calls.create(to=row['number'],from_=self.phone.config['fromNumber'],
                        url=self.url(cid,'start'),method='POST',timeout=35,time_limit=600,
                        status_callback=self.url(cid,'status'),status_callback_method='POST',
                        status_callback_event=['initiated','ringing','answered','completed'])
                    with self.phone.lock:
                        row['parentSid']=result.sid
                        if row['status']=='preparing':row['status']='connecting'
                        row['serviceOperations'][identity]={'ok':True};self.phone.save()
                except Exception:
                    with self.phone.lock:
                        row['status']='failed';row['serviceOperations'][identity]={'ok':False,'error':'真实拨号未确认成功，没有自动重拨。'};self.phone.save()
                    return
                if session.get('closed') or self.is_canceled(session,service_call_id) or row['status'] in {'canceled','ending'}:
                    # A pre-SID cancel may already have marked the reservation completed.
                    # The newly returned carrier leg still needs an actual hangup. Leave
                    # failures in ending so the watchdog can retry; never hide a live leg
                    # behind a terminal "dial failed" record.
                    with self.phone.lock:row['status']='ending';self.phone.save()
                    try:self.phone.end(session['owner'],cid)
                    except ValueError:pass
                return
            cid=session['calls'].get(service_call_id)
            if not cid:raise ValueError('No real call for this command')
            row=self.phone.calls[cid]
            if operation=='hangup' and not command.get('force') and any(m.get('delivery')=='queued' and time.time()-m.get('queuedAt',0)<20 for m in row.get('messages',[])):return
            session['operations'][identity]='dispatching'
            try:
                if operation=='speak':
                    text=command.get('text','')
                    if not isinstance(text,str) or not 0<len(text)<=500:raise ValueError('Say one or two short sentences (max 500 characters)')
                    if row['status']!='in-progress':raise ValueError('Wait for the human to answer before speaking')
                    message={'id':identity,'speaker':'agent','text':text,'source':'twilio-tts','delivery':'queued','queuedAt':time.time()}
                    with self.phone.lock:row['messages'].append(message);self.phone.save()
                    self.phone.client().calls(row['parentSid']).update(twiml=self.twiml(cid,text,identity))
                elif operation=='hangup':self.phone.end(session['owner'],cid)
                else:raise ValueError('Unknown phone operation')
                with self.phone.lock:row['serviceOperations'][identity]={'ok':True};self.phone.save()
            except Exception:
                with self.phone.lock:
                    for message in row['messages']:
                        if message['id']==identity:message['delivery']='failed'
                    row['serviceOperations'][identity]={'ok':False,'error':'电话操作未确认成功，请检查当前通话状态。',
                        **({'retryAfter':time.time()+3} if operation=='hangup' else {})};self.phone.save()

    def url(self, cid, event, **params):
        from urllib.parse import urlencode
        return self.phone.config['publicUrl']+'/twilio/agent/'+event+'?'+urlencode({'id':cid,**params})

    def gather(self, response, cid, greeting=None):
        round_id=secrets.token_hex(8)
        gather=response.gather(input='speech',language='cmn-Hans-CN',speech_model='default',speech_timeout='1',timeout=20,
            action_on_empty_result=True,action=self.url(cid,'speech',round=round_id),method='POST',
            partial_result_callback=self.url(cid,'partial',round=round_id),partial_result_callback_method='POST')
        if greeting:gather.say(greeting,voice='Polly.Zhiyu',language='cmn-CN')

    def twiml(self, cid, text=None, message_id=None):
        from twilio.twiml.voice_response import VoiceResponse
        response=VoiceResponse()
        if text:
            response.say(text,voice='Polly.Zhiyu',language='cmn-CN')
            response.redirect(self.url(cid,'played',message=message_id),method='POST')
        else:self.gather(response,cid)
        return str(response)

    def callback(self, path, params):
        from twilio.twiml.voice_response import VoiceResponse
        route,_,query=path.partition('?');query=parse_qs(query)
        cid=query.get('id',[''])[0];event=route.rsplit('/',1)[-1]
        with self.phone.lock:
            row=self.phone.calls.get(cid)
            if not row or row.get('source')!='agent' or params.get('AccountSid')!=self.phone.config['accountSid']:
                raise PermissionError('Unknown agent call')
            if row.get('parentSid') and params.get('CallSid')!=row['parentSid']:raise PermissionError('Call mismatch')
            # A signed callback can precede the REST create response.
            row.setdefault('parentSid',params['CallSid'])
            response=VoiceResponse()
            if event=='status':
                status=params.get('CallStatus');sequence=int(params.get('SequenceNumber','0'))
                if status not in {'queued','initiated','ringing','in-progress','completed','busy','failed','no-answer','canceled'}:raise ValueError('Invalid status')
                if row['status'] not in {'completed','busy','failed','no-answer','canceled'} and sequence>row['sequence']:
                    row['sequence']=sequence;row['status']='connecting' if status in {'queued','initiated'} else status
                    if status in {'completed','busy','failed','no-answer','canceled'}:row['endedAt']=time.time()
            elif row['status'] in {'ending','completed','busy','failed','no-answer','canceled'}:
                response.hangup()
            elif event=='start':
                row['status']='in-progress';self.phone.save()
                self.gather(response,cid,'您好，我是 AI 助手，电话已接通。')
            elif event=='partial':
                round_id=query.get('round',[''])[0]
                if round_id not in row['finalRounds']:row['partial']=params.get('UnstableSpeechResult','')[:2000]
            elif event=='speech':
                round_id=query.get('round',[''])[0]
                text=params.get('SpeechResult','').strip()[:2000]
                if text and round_id not in row['finalRounds']:
                    row['messages'].append({'id':'human-'+round_id,'speaker':'human','text':text,'source':'twilio-speech-recognition'})
                    row['finalRounds'].append(round_id);row['partial']=''
                self.gather(response,cid)
            elif event=='played':
                mid=query.get('message',[''])[0]
                for message in row['messages']:
                    if message['id']==mid:message['delivery']='played'
                self.gather(response,cid)
            else:raise ValueError('Unknown callback')
            self.phone.save()
            return str(response).encode()
