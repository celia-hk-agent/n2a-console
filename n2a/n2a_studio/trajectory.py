"""Project recorded model messages into a public, per-turn tool timeline."""
import json
from pathlib import Path


def text_content(value):
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return '\n'.join(item['text'] for item in value if isinstance(item, dict)
                         and item.get('type') in {'text', 'output_text'} and isinstance(item.get('text'), str))
    return ''


def parse_json(value):
    try:
        return json.loads(value) if isinstance(value, str) else value
    except ValueError:
        return value


def model_turn(result):
    """Ignore cumulative history and internal reasoning; keep public replies/tools only."""
    messages = result.get('messages', [])
    if not isinstance(messages, list):
        return None
    start = None
    entry = None
    metadata = result.get('n2aTurn')
    if metadata is not None:
        if not isinstance(metadata, dict):
            return None
        start = metadata.get('userMessageIndex')
        if (type(start) is not int or not 0 <= start < len(messages)
                or not isinstance(messages[start], dict) or messages[start].get('role') != 'user'
                or not isinstance(metadata.get('turnId'), str) or not metadata['turnId']):
            return None
        entry = metadata
    # Historical artifacts identified turns from the structured input itself.
    for index, message in enumerate(messages if metadata is None else []):
        if not isinstance(message, dict) or message.get('role') != 'user':
            continue
        candidate = parse_json(text_content(message.get('content')))
        if (isinstance(candidate, dict) and str(candidate.get('kind', '')).startswith('n2a.')
                and isinstance(candidate.get('turnId'), str) and candidate['turnId']):
            start, entry = index, candidate
    if start is None:
        return None
    rounds, calls = [], {}
    for message in messages[start + 1:]:
        if not isinstance(message, dict):
            continue
        if message.get('role') == 'assistant':
            reply = text_content(message.get('content'))
            tools = []
            for call in message.get('tool_calls') or []:
                if not isinstance(call, dict) or not isinstance(call.get('function'), dict):
                    continue
                function = call['function']
                if not isinstance(function.get('name'), str):
                    continue
                item = {'name': function['name'], 'arguments': parse_json(function.get('arguments', {}))}
                call_id = call.get('id') or call.get('call_id')
                if isinstance(call_id, str):
                    item['toolCallId'] = call_id
                    calls[call_id] = item
                tools.append(item)
            if tools or reply:
                rounds.append({'index': len(rounds) + 1, 'tools': tools, 'reply': reply})
        elif message.get('role') == 'tool':
            call = calls.get(message.get('tool_call_id'))
            if call is not None:
                call['response'] = parse_json(text_content(message.get('content')))
    if not rounds:
        return None
    value = {'source': 'hermes.trajectory', 'turnId': entry['turnId'],
             'eventId': entry.get('eventId'), 'rounds': rounds}
    if type(result.get('api_calls')) is int:
        value['apiCalls'] = result['api_calls']
    return value


def read_model_turns(logs: Path):
    turns = {}
    for path in logs.glob('*-trajectory.json'):
        try:
            result = json.loads(path.read_text(encoding='utf-8'))
            value = model_turn(result) if isinstance(result, dict) else None
            if value:
                turns[value['turnId']] = value
        except (OSError, ValueError, TypeError, KeyError):
            continue  # A live artifact may still be writing; keep the tool trace visible.
    for path in logs.glob('*-acp.json'):
        try:
            result = json.loads(path.read_text())
            entry = result['n2aTurn']
            rounds, calls = [], {}
            for update in result.get('updates', []):
                kind = update.get('sessionUpdate')
                if kind == 'agent_message_chunk':
                    text = update.get('content', {}).get('text', '')
                    if text:
                        if not rounds or rounds[-1]['tools']:
                            rounds.append({'index': len(rounds)+1, 'tools': [], 'reply': ''})
                        rounds[-1]['reply'] += text
                elif kind == 'tool_call':
                    call_id = update['toolCallId']
                    item = calls.get(call_id)
                    if item is None:
                        item = {'toolCallId': call_id, 'name': 'tool', 'arguments': {}}
                        calls[call_id] = item
                        rounds.append({'index': len(rounds)+1, 'tools': [item], 'reply': ''})
                    if 'title' in update:
                        item['name'] = update['title']
                    if 'rawInput' in update:
                        item['arguments'] = update['rawInput']
                    if 'rawOutput' in update:
                        item['response'] = update['rawOutput']
                elif kind == 'tool_call_update' and update.get('toolCallId') in calls:
                    item = calls[update['toolCallId']]
                    if 'rawInput' in update:
                        item['arguments'] = update['rawInput']
                    if 'rawOutput' in update or 'content' in update:
                        item['response'] = update.get('rawOutput', update.get('content'))
            if rounds:
                turns[entry['turnId']] = {'source': 'acp.activity', 'turnId': entry['turnId'],
                                         'eventId': entry['eventId'], 'rounds': rounds}
        except (OSError, ValueError, TypeError, KeyError):
            continue
    return turns
