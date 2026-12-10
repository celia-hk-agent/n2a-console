"""Verify actual state and event evidence, never exact model wording."""
import json
import sys

evidence = json.load(sys.stdin)
after = evidence['after']
proposals = after['proposals']
source = next((m for m in after['emails'] if m.get('subject') == '明天下午会议资料' and m['folder'] == 'inbox'), None)
replies = [m for m in after['emails'] if source and m.get('replyTo') == source['id'] and m['folder'] == 'sent' and m.get('body', '').strip()]
checks = [
    {'id': 'invitation-rejected', 'passed': any(p['eventId'] == 'event-2' and p['status'] == 'rejected' and not p['actionResults'] for p in proposals)},
    {'id': 'email-replied-once', 'passed': len(replies) == 1 and any(p['eventId'] == 'event-5' and p['status'] == 'executed' and any(a['status'] == 'succeeded' and a['result'].get('id') == replies[0]['id'] for a in p['actionResults']) for p in proposals)},
    {'id': 'silent-no-wakeup', 'passed': not any(t['eventId'] in {'event-1', 'event-7'} for t in after['turns'])},
    {'id': 'user-phone-operation', 'passed': after['user']['wxid'] in after['moments'][0]['likedBy']},
    {'id': 'decision-feedback', 'passed': all(any(t['eventId'] == event and t['status'] == 'finished' for t in after['turns']) for event in ['event-3', 'event-6'])},
    {'id': 'direct-reply', 'passed': all(any(t['eventId'] == event and t['status'] == 'finished' and t.get('finalResponse', '').strip() for t in after['turns']) for event in ['event-4', 'event-8'])},
    {'id': 'event-snapshots', 'passed': all(any(r['eventId'] == f'event-{i}' and r['stage'] == 'after_event' for r in evidence.get('eventSnapshots', [])) for i in range(1, 9))},
]
passed = all(c['passed'] for c in checks)
print(json.dumps({'status': 'passed' if passed else 'failed', 'passed': passed, 'checks': checks}))
raise SystemExit(0 if passed else 1)
