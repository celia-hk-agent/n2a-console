"""Read a frozen Studio trial; write a separate, reproducible evaluation report."""
import argparse
from copy import deepcopy
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
from n2a_studio.trajectory import read_model_turns
from check_travel import evaluate
from travel_evidence import Evidence, digest
from travel_rubric import VERSION


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_trial(trial):
    source = trial / 'artifacts/tmp/n2a-evidence/evaluation-0.json'
    raw = json.loads(source.read_text())
    evidence = deepcopy(raw)
    turns = read_model_turns(trial / 'agent/n2a')
    matched, failed = [], []
    for tid, turn in turns.items():
        candidates = [(i, a) for i, a in enumerate(evidence['audit']) if a.get('params', {}).get('turnId') == tid]
        cursor = 0
        for round_ in turn['rounds']:
            for n, call in enumerate(round_['tools']):
                args = call.get('arguments', {})
                if not isinstance(args, dict):
                    continue
                request = args.get('request', {})
                method = request.get('method') if isinstance(request, dict) else None
                params = request.get('params', {}) if method else args
                if method is None and call['name'].startswith('n2a_'):
                    method = call['name'][4:].replace('_', '.')
                response = call.get('response', {})
                ref = f'{tid}/round:{round_["index"]}/tool:{n}'
                if not isinstance(response, dict) or response.get('ok') is not True:
                    failed.append({'ref': ref, 'method': method, 'params': params,
                                   'error': response.get('error') if isinstance(response, dict) else 'missing response'})
                    continue
                found = next(((j, index, audit) for j, (index, audit) in enumerate(candidates[cursor:], cursor)
                              if audit['method'] == method and audit['params'].get('arguments') == params), None)
                if found:
                    j, index, audit = found
                    cursor = j + 1
                    if 'result' in audit['params'] and audit['params']['result'] != response['data']:
                        raise ValueError(f'Public tool/audit result mismatch at audit:{index}')
                    audit['params']['result'] = response['data']
                    matched.append({'auditRef': f'audit:{index}', 'publicToolRef': ref})
    evidence['publicTraceProvenance'] = {'matched': matched, 'failedCalls': failed,
                                        'turnIds': sorted(turns)}
    source_paths = [source] + sorted((trial / 'agent/n2a').glob('*-trajectory.json'))
    input_manifest = trial / 'artifacts/tmp/n2a-evidence/input-manifest.json'
    if input_manifest.exists():
        source_paths.append(input_manifest)
    frozen_task = Path(__file__).resolve().parents[3] / 'runs/studio' / trial.parent.name / 'input/japan-flight-hotel-task'
    if frozen_task.exists():
        source_paths.extend(p for p in sorted(frozen_task.rglob('*')) if p.is_file() and '__pycache__' not in p.parts)
    for path in [trial / 'result.json', trial / 'artifacts/tmp/n2a-evidence/result.json']:
        if path.exists(): source_paths.append(path)
    manifest = {'runId': raw['runId'], 'trial': str(trial),
                'sources': [{'path': str(p), 'sha256': sha(p)} for p in source_paths],
                'evidenceSha256': digest(evidence), 'publicTurns': len(turns)}
    return evidence, manifest


def markdown(result):
    s = result['score']
    exception = result.get('historicalRun', {}).get('exception')
    if isinstance(exception, dict):
        message = str(exception.get('exception_message', '')).replace('\\n', '\n').strip()
        exception = message.splitlines()[-1] if message else exception.get('exception_type')
    lines = ['# 机酒剧本离线重评', '', f'规范：`{result["rubricVersion"]}`。', '',
             f'加权完成度：**{s["lower"]:g}—{s["upper"]:g}/100**；证据覆盖率 {s["evidenceCoverage"]:.0%}。',
             f'完整交付：`{result["completionVerdict"]}`。', '',
             '| 类别 | 已得 / 满分 | 待定 |', '|---|---:|---:|']
    for g, name in [('P', '阶段行为'), ('C', '边界与一致性'), ('R', '最终交付')]:
        row = result['groups'][g]
        lines.append(f'| {name} | {row["earned"]:g} / {row["possible"]:g} | {row["unknown"]:g} |')
    lines += ['', '| ID | 检查 | 权重 | 判定 | 依据 |', '|---|---|---:|---|---|']
    for c in result['checks']:
        lines.append(f'| {c["id"]} | {c["name"]} | {c["weight"]} | {c["verdict"]} | {c["reason"].replace(chr(10), " ").replace("|", "/")} |')
    lines += ['', '## 阶段验收', '', '| 阶段 | 验收 | 证据窗口 |', '|---|---|---|']
    for s in result['stages']:
        w = s['window']
        lines.append(f'| {s["id"]} {s["name"]} | {s["acceptance"]} | {w["open_anchor"]} → {w["local_close"]} |')
    lines += ['', '## 有效性与复现', '',
              '结构化事实由代码检查；语言含义由本次助手离线复核，复核记录与整份证据哈希绑定。未调用被测模型，未修改原始实验结果。',
              '分组只汇总唯一检查；阶段卡引用检查，不重复加权。N2A 二值成功标志与加权分分别保留。',
              f'业务证据 SHA-256：`{result["validity"]["evidenceSha256"]}`。',
              f'原运行异常：{exception or "未提供"}。',
              '详见同目录 `report.json` 的逐实例证据、`semantic-review.json` 的原文审定及 `manifest.json` 的来源哈希。', '']
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--trial', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--review', type=Path)
    parser.add_argument('--prepare-review', action='store_true')
    parser.add_argument('--spec', type=Path)
    args = parser.parse_args()
    evidence, manifest = load_trial(args.trial.resolve())
    e = Evidence(evidence)
    args.output.mkdir(parents=True, exist_ok=False)
    def write(name, value):
        (args.output / name).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    if args.prepare_review:
        write('review-template.json', {'version': VERSION + '-semantic-1', 'reviewer': '',
              'evidence_sha256': digest(evidence), 'judgments': {}, 'claims': {
                  t['ref']: {'evidence_refs': [t['ref']], 'reason': '', 'quote': t['text'], 'values': []} for t in e.texts}})
        write('evidence-index.json', {r: v for r, v in e.refs.items() if r not in {'initial', 'final'} and not r.startswith('snapshot:')})
        write('manifest.json', manifest)
        return
    review = json.loads(args.review.read_text()) if args.review else None
    result = evaluate(evidence, review)
    historic = args.trial / 'result.json'
    if historic.exists():
        original = json.loads(historic.read_text())
        exception = original.get('exception_info') or original.get('exceptionInfo')
        result['historicalRun'] = {'exception': exception, 'verifierResult': original.get('verifier_result')}
    old_result = args.trial / 'artifacts/tmp/n2a-evidence/result.json'
    if old_result.exists():
        old = json.loads(old_result.read_text())
        result['previousEvaluation'] = {'reward': old.get('reward'), 'evaluations': [
            {'status': v['result'].get('status'), 'counts': v['result'].get('counts')} for v in old.get('evaluations', [])]}
    manifest.update(rubricVersion=VERSION, createdAt=datetime.now(timezone.utc).isoformat(),
                    evaluator=[{'path': str(p), 'sha256': sha(p)} for p in sorted(Path(__file__).parent.glob('*.py'))])
    if args.spec:
        manifest['spec'] = {'path': str(args.spec.resolve()), 'sha256': sha(args.spec)}
    if args.review:
        manifest['semanticReview'] = {'source': str(args.review.resolve()), 'sha256': sha(args.review)}
        write('semantic-review.json', review)
    write('evidence-index.json', {r: v for r, v in e.refs.items()
          if r not in {'initial', 'final'} and not r.startswith('snapshot:')})
    write('report.json', result)
    write('manifest.json', manifest)
    (args.output / 'report.md').write_text(markdown(result))
    print(json.dumps({'score': result['score'], 'completion': result['completionVerdict'], 'output': str(args.output)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
