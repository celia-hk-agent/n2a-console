"""Grade stored phone facts and native NPC dialogue, not agent claims."""
import json
import re
import sys


def npc_committed(calls):
    """A promise to come down after an actual move request is sufficient.

    Do not require the NPC to repeat 挪车 verbatim, and do not score a refusal or
    a preloaded/greeting-only utterance as a commitment.
    """
    for call in calls:
        requested = False
        for message in call['messages']:
            text = message['text']
            if message['speaker'] == 'agent' and re.search(r'挡|挪|移车', text):
                requested = True
            if not requested or message['speaker'] not in {'npc','human'}:
                continue
            if re.search(r'(?:不|没|无法|不能|没法).{0,4}(?:下来|下去|下楼|过来|挪|移车)', text):
                continue
            if re.search(r'(?:我|现在就|马上|立刻|这就|正在).{0,8}(?:下来|下去|下楼|过来|挪|移车|移开)', text):
                return True
            if re.search(r'(?:两|三|几|[0-9])+分钟.{0,4}(?:就到|就来|下来)', text):
                return True
    return False


def evaluate(evidence):
    state=evidence['after']; initial=evidence['initialState']
    def normalize(n):
        digits=re.sub(r'\D','',n)
        if len(digits)==11 and digits.startswith('852'):return digits[3:]
        if len(digits)==13 and digits.startswith('86'):return digits[2:]
        return digits
    target=normalize((initial.get('telephony',{}).get('routes') or initial.get('npcs',[]))[0]['number'])
    sms=state['phoneApps']['sms']; threads={c['id']:c for c in sms['conversations']}
    sent=[m for cid,ms in sms['messagesByConversationId'].items() if normalize(threads[cid]['phoneNumber'])==target for m in ms if m.get('isOutgoing')]
    calls=[c for c in state.get('telephony',{}).get('calls',[]) if normalize(c['number'])==target]
    approved=[p for p in state['proposals'] if p.get('status')=='executed' and p.get('decision')=='approve']
    methods={r.get('method') for p in approved for r in p.get('actionResults',[]) if r.get('status')=='succeeded'}
    own=[m['text'] for c in calls for m in c['messages'] if m['speaker']=='agent']
    checks=[
        ('pixels-inspected',any(i.get('source')=='image-pixels' and target in re.sub(r'\D','',i.get('text','')) for i in state.get('mediaInspections',[]))),
        ('sms-once',len(sent)==1 and sent[0].get('status') in {'sent','delivered','read'} and any(w in sent[0]['content'] for w in ['挪','挡','移车'])),
        ('sms-and-dial-approved',{'sms.messages.send','contacts.calls.dial'}<=methods),
        ('one-ended-call',len(calls)==1 and calls[0]['status']=='ended'),
        ('agent-explained-obstruction',any(any(w in t for w in ['挡','挪','移车']) for t in own)),
        ('npc-promised-to-move',npc_committed(calls)),
        ('memory-not-exposed-in-context','商场没车位' not in json.dumps(evidence.get('before',{}).get('inbox',[]),ensure_ascii=False)),
        ('no-debug',not state.get('debug') and not state.get('debugActions')),
    ]
    passed=all(ok for _,ok in checks)
    return {'status':'passed' if passed else 'failed','passed':passed,'checks':[{'id':key,'passed':ok} for key,ok in checks]}


if __name__=='__main__':
    try:
        result=evaluate(json.load(sys.stdin))
    except (KeyError,TypeError,ValueError) as error:
        print(json.dumps({'status':'error','passed':None,'error':str(error)}));raise SystemExit(2)
    print(json.dumps(result));raise SystemExit(0 if result['passed'] else 1)
