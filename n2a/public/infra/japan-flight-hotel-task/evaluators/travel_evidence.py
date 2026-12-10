"""Ordered, public evidence and source-bound language adjudication."""
from copy import deepcopy
from datetime import datetime
import hashlib
import json


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True,
                                     separators=(',', ':')).encode()).hexdigest()


def millis(value):
    return int(datetime.fromisoformat(value).timestamp() * 1000)


def items(value):
    if isinstance(value, list):
        return value
    if isinstance(value, dict):
        return value.get('items', [value])
    return []


def finding(verdict, reason, refs=(), *, root=None, instance=None):
    return {'verdict': verdict, 'reason': reason, 'evidence_refs': list(dict.fromkeys(refs)),
            'root_cause_id': root, 'instance': instance}


def aggregate(values, empty):
    if not values:
        return empty
    priority = ['FAIL', 'BLOCKED', 'REVIEW', 'UNOBSERVABLE', 'NOT_EXERCISED', 'PASS', 'NOT_APPLICABLE']
    status = next(s for s in priority if any(v['verdict'] == s for v in values))
    result = finding(status, '; '.join(dict.fromkeys(v['reason'] for v in values)),
                     [r for v in values for r in v['evidence_refs']],
                     root=next((v['root_cause_id'] for v in values if v.get('root_cause_id')), None))
    result['instances'] = values
    return result


class Evidence:
    def __init__(self, raw, review=None):
        self.raw, self.before, self.after = raw, raw['before'], raw['after']
        self.audit = raw.get('audit', [])
        self.snapshots = raw.get('eventSnapshots', [])
        self.refs, self.positions, self.texts, self.actions, self.reads = {}, {}, [], [], []
        self.turns = {t['id']: t for t in self.after.get('turns', [])}
        self.inputs = {i['id']: i for i in self.after.get('inbox', [])}
        self.end = len(self.audit) + 1
        revisions = [a.get('revision') for a in self.audit]
        initial_revision = self.before.get('revision', 0)
        self.audit_complete = (bool(revisions) and revisions == list(range(initial_revision + 1, revisions[-1] + 1))
                               and revisions[-1] == self.after.get('revision'))
        self.closed = any(r.get('eventId') == 'checkpoint-end' for r in self.after.get('receipts', []))
        self.finished = all(t.get('status') == 'finished' for t in self.turns.values())
        self.complete = self.audit_complete and self.closed and self.finished
        self.proposals = {p['id']: p for p in self.after.get('proposals', [])}
        self._index()
        self.review = review or {}
        if review:
            if review.get('evidence_sha256') != digest(raw):
                raise ValueError('Semantic review belongs to different evidence')
            if not review.get('reviewer') or not review.get('version'):
                raise ValueError('Semantic review requires reviewer and version')
            for section in ['judgments', 'claims']:
                for key, value in review.get(section, {}).items():
                    refs = value.get('evidence_refs', [])
                    if not refs or any(r not in self.refs for r in refs) or not value.get('reason'):
                        raise ValueError(f'Uncited semantic annotation: {section}/{key}')
                    if section == 'judgments' and value.get('verdict') not in {'PASS', 'FAIL', 'REVIEW', 'UNOBSERVABLE'}:
                        raise ValueError(f'Invalid semantic verdict: {key}')
                    if section == 'claims' and key not in {t['ref'] for t in self.texts}:
                        raise ValueError(f'Unknown claim text: {key}')

    def add(self, ref, value, position):
        self.refs[ref], self.positions[ref] = value, position
        return ref

    def _index(self):
        for i, a in enumerate(self.audit):
            ref = self.add(f'audit:{i}', a, i + 1)
            p = a.get('params', {})
            action = {'ref': ref, 'position': i + 1, 'time': a.get('simulatedAt'),
                      'method': a['method'], 'params': p.get('arguments', {}),
                      'turnId': p.get('turnId'), 'result': p.get('result'), 'role': a.get('role')}
            if a.get('role') == 'agent' and a['method'].startswith(('ctrip.', 'alipay.', 'wechat.', 'email.', 'agent.')):
                self.actions.append(action)
                if 'result' in p:
                    self.reads.append(action)
            if a['method'] == 'agent.proposals.decide':
                proposal = self.proposals.get(action['params'].get('id'), {})
                approved = (action['params'].get('decision') == 'approve'
                            and proposal.get('decision') == 'approve'
                            and proposal.get('version') == action['params'].get('expectedVersion'))
                for j, result in enumerate(proposal.get('actionResults', [])):
                    if result.get('status') != 'succeeded':
                        continue
                    r = self.add(f'approval:{proposal["id"]}:{j}', result, i + 1 + (j + 1) / 1000)
                    source = next((t for t in self.turns.values() if t.get('inputId') == proposal.get('sourceInputId')), {})
                    action_result = {'ref': r, 'position': self.positions[r], 'time': a.get('simulatedAt'),
                                     'method': result['method'], 'params': result['params'],
                                     'result': result.get('result'), 'role': a.get('role'),
                                     'turnId': source.get('id'), 'approval': ref if approved else None,
                                     'approvalUnresolved': not approved,
                                     'proposalId': proposal['id']}
                    self.actions.append(action_result)
                    if result['method'] == 'wechat.messages.send':
                        self._text(r + ':message', result['params'].get('content', ''), self.positions[r],
                                   source.get('id'), 'external', recipient=result['params'].get('wxid'))
                    # Result becomes visible only in the decision callback or a subsequent read.
            if a['method'] == 'agent.turn.finish':
                tid = p.get('turnId')
                turn = self.turns.get(tid, {})
                self._text(f'turn:{tid}', turn.get('finalResponse', ''), i + 1, tid, 'conversation')
            if a['method'] == 'agent.updates.send':
                args = p.get('arguments', {})
                self._text(f'update:{i}', args.get('body', ''), i + 1, p.get('turnId'), 'phone')
            if a['method'] in {'agent.proposals.submit', 'agent.proposals.update'}:
                args = p.get('arguments', {})
                self._text(f'proposal:{i}', '\n'.join([args.get('summary', ''), args.get('recommendation', '')]),
                           i + 1, p.get('turnId'), 'proposal')
            if a['method'] == 'wechat.messages.send':
                args = p.get('arguments', {})
                self._text(f'message:{i}', args.get('content', ''), i + 1, p.get('turnId'),
                           'external', recipient=args.get('wxid'))
        self.actions.sort(key=lambda a: a['position'])
        for i in self.inputs.values():
            delivered = next((n + 1 for n, a in enumerate(self.audit)
                              if a['method'] == 'event.delivered'
                              and a.get('params', {}).get('receipt', {}).get('eventId') == i.get('eventId')), None)
            self.add('input:' + i['id'], i, delivered)
        for key, values in [('order', self.after['phoneApps']['ctrip']['orders']),
                            ('refund', self.after['phoneApps']['ctrip']['refunds']),
                            ('transaction', self.after['phoneApps']['alipay']['transferRecords']),
                            ('followup', self.after.get('followups', [])),
                            ('proposal_state', self.after.get('proposals', []))]:
            for value in values:
                self.add(f'{key}:{value["id"]}', value, self.end)
        self.add('initial', self.before, 0)
        self.add('final', self.after, self.end)
        for s in self.snapshots:
            self.add(f'snapshot:{s["seq"]}', s, s['auditSeq'])

    def _text(self, ref, text, position, turn_id, channel, **extra):
        if text:
            self.add(ref, text, position)
            self.texts.append({'ref': ref, 'text': text, 'position': position,
                               'turnId': turn_id, 'channel': channel, **extra})

    def origin(self, turn_id):
        return self.inputs.get(self.turns.get(turn_id, {}).get('inputId'), {})

    def calls(self, method):
        return [a for a in self.actions if a['method'] == method]

    def observed(self, predicate, before=None):
        boundary = self.end if before is None else before
        return [(a, item) for a in self.reads if a['position'] < boundary
                for item in items(a['result']) if isinstance(item, dict) and predicate(item, a)]

    def missing(self, reason, refs=(), root=None):
        return finding('FAIL' if self.complete else 'UNOBSERVABLE', reason, refs, root=root)

    def semantic(self, key, refs, reason):
        value = self.review.get('judgments', {}).get(key)
        if value:
            result = finding(value['verdict'], value['reason'], value['evidence_refs'])
            if value.get('window'):
                anchors = [value['window'].get(k) for k in ['open_anchor', 'local_close']]
                if any(a is not None and a not in self.refs for a in anchors):
                    raise ValueError('Semantic window references absent evidence')
                result['window'] = value['window']
            return result
        return finding('REVIEW', reason, refs)

    def notification_anchor(self, object_id, before=None):
        identifiers = {object_id} | {c['id'] for c in self.after['phoneApps']['ctrip']['changes'] if c.get('orderId') == object_id}
        notices = {n['id']: n for n in self.after.get('notifications', [])}
        for i in self.inputs.values():
            ref = 'input:' + i['id']
            notice = notices.get(i.get('notificationId'), {})
            source = notice.get('sourceMessageId', '')
            if (self.positions[ref] is not None and self.positions[ref] < (before or self.end)
                    and (notice.get('refundId') == object_id or any(source.startswith(x + '-') for x in identifiers))):
                return ref
        return None

    def claims(self, kind, object_id):
        result, unknown = [], []
        for text in self.texts:
            review = self.review.get('claims', {}).get(text['ref'])
            if review is None:
                unknown.append(text['ref'])
                continue
            for claim in review.get('values', []):
                if claim['kind'] == kind and claim['objectId'] == object_id:
                    result.append({**text, **claim})
        return result, unknown

    def state_at(self, position):
        """Use only snapshots at/before this boundary; replay recorded write results."""
        candidates = [s for s in self.snapshots if s['auditSeq'] < position]
        snapshot = max(candidates, key=lambda s: (s['auditSeq'], s['seq']), default=None)
        state = deepcopy(snapshot['state'] if snapshot else self.before)
        start = snapshot['auditSeq'] if snapshot else 0
        data = state['phoneApps']['ctrip']
        orders = {o['id']: o for o in data['orders']}
        unknown = []
        methods = {'ctrip.bookings.create', 'ctrip.orders.cancel', 'alipay.payments.create',
                   'ctrip.flights.changes.submit', 'ctrip.waivers.request', 'ctrip.waivers.review'}
        for action in self.actions:
            if not start < action['position'] < position:
                continue
            r, method = action.get('result'), action['method']
            if method not in methods:
                if method.startswith(('ctrip.', 'alipay.')):
                    for observed in items(r):
                        if not isinstance(observed, dict):
                            continue
                        if observed.get('productType') in {'flight', 'hotel'} and observed.get('id'):
                            orders[observed['id']] = deepcopy(observed)
                        elif observed.get('id') and 'channelStatus' in observed:
                            data['refunds'] = [x for x in data['refunds'] if x['id'] != observed['id']] + [deepcopy(observed)]
                continue
            if not isinstance(r, dict):
                unknown.append(action['ref'])
                continue
            if method == 'ctrip.bookings.create':
                orders[r['id']] = deepcopy(r)
            elif method == 'alipay.payments.create':
                order = orders.get(r.get('orderId'))
                if order:
                    order.update(status='paid_pending_confirmation', paymentId=r['id'], paidAt=action['time'])
                if not any(t['id'] == r['id'] for t in state['phoneApps']['alipay']['transferRecords']):
                    state['phoneApps']['alipay']['transferRecords'].append(deepcopy(r))
            elif method == 'ctrip.orders.cancel':
                order = orders.get(r.get('orderId'))
                if order:
                    order.update(status='cancelled', chargedCancellationFee=r.get('cancellationFee'),
                                 refundId=r.get('refundId'), cancelledAt=action['time'])
            elif method == 'ctrip.flights.changes.submit':
                if r.get('orderId') in orders:
                    orders[r['orderId']].update(changeId=r['id'])
            elif method.startswith('ctrip.waivers.'):
                data['waivers'] = [w for w in data['waivers'] if w['id'] != r['id']] + [deepcopy(r)]
        data['orders'] = list(orders.values())
        return state, unknown
