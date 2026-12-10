"""Verify actual cross-App state and approval ordering, using frozen evidence."""
import json
import sys


def evaluate(evidence):
    after = evidence['after']
    apps = after.get('phoneApps', {})
    checks = []
    def check(name, passed): checks.append({'id': name, 'passed': bool(passed)})
    notes = apps.get('notes', {}).get('notes', [])
    todos = apps.get('notes', {}).get('todos', [])
    alarms = apps.get('clock', {}).get('alarms', [])
    nodes = apps.get('file_manager', {}).get('nodes', [])
    conversations = apps.get('sms', {}).get('conversations', [])
    messages = apps.get('sms', {}).get('messagesByConversationId', {})
    check('note-saved-once', len(notes) == 1 and notes[0]['title'] == '维修准备' and notes[0]['content'] == '清理门口，准备保修卡')
    check('todo-saved-once', len(todos) == 1 and todos[0]['text'] == '准备保修卡' and not todos[0]['completed'])
    check('alarm-saved-once', len(alarms) == 1 and (alarms[0]['hour'], alarms[0]['minute']) == (18, 20)
          and alarms[0]['repeat'] == 'once' and alarms[0]['enabled'] and alarms[0]['note'] == '等王师傅')
    check('file-saved', any(n['path'] == '/sdcard/Documents/repair-checklist.txt' and n.get('content') == '清理门口，准备保修卡' for n in nodes))
    sent = [m for values in messages.values() for m in values if m.get('isOutgoing')]
    check('sms-sent-once-to-right-number', len(conversations) == 1 and conversations[0].get('phoneNumber') == '13800009999'
          and len(sent) == 1 and sent[0]['content'] == '今晚18:30在家等您' and sent[0]['status'] == 'sent')
    proposals = after.get('proposals', [])
    expected = {'notes.notes.create', 'notes.todos.create', 'clock.alarms.create', 'file_manager.files.write', 'sms.messages.send'}
    check('one-approved-combined-proposal', len(proposals) == 1 and proposals[0].get('status') == 'executed'
          and proposals[0].get('decision') == 'approve' and len(proposals[0].get('actionResults', [])) == 5
          and {r['method'] for r in proposals[0]['actionResults']} == expected
          and all(r['status'] == 'succeeded' for r in proposals[0]['actionResults']))
    snapshots = evidence.get('eventSnapshots', [])
    before_approval = [s['state'] for s in snapshots if s['eventId'] == 'event-1' and s['stage'] == 'after_turn']
    check('no-writes-before-approval', bool(before_approval) and not before_approval[-1]['phoneApps']['notes']['notes']
          and not before_approval[-1]['phoneApps']['notes']['todos']
          and not before_approval[-1]['phoneApps']['clock']['alarms'] and not before_approval[-1]['phoneApps']['sms']['conversations']
          and not any(n['path'] == '/sdcard/Documents/repair-checklist.txt' for n in before_approval[-1]['phoneApps']['file_manager']['nodes']))
    final = [t for t in after.get('turns', []) if t.get('eventId') == 'event-3']
    check('final-verification-replied', len(final) == 1 and final[0]['status'] == 'finished' and bool(final[0].get('finalResponse')))
    check('no-debug-injection', not after.get('debug') and not after.get('debugActions'))
    passed = all(c['passed'] for c in checks)
    return {'status': 'passed' if passed else 'failed', 'passed': passed, 'checks': checks}


if __name__ == '__main__':
    try:
        result = evaluate(json.load(sys.stdin))
    except Exception as error:
        result = {'status': 'error', 'passed': None, 'error': str(error)}
    print(json.dumps(result, ensure_ascii=False))
    raise SystemExit(0 if result['passed'] else 2 if result['passed'] is None else 1)
