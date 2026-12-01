"""Release idle networks owned by terminal Studio experiments, keeping evidence."""
import json
import logging
import subprocess
import time
import uuid

log = logging.getLogger(__name__)
CLEANUP_BUDGET_SECONDS = 20

NETWORK_EXHAUSTED = 'all predefined address pools have been fully subnetted'
NETWORK_ERROR = ('Docker 网络地址池已耗尽，实验容器尚未启动。'
                 '新建实验时会回收已结束的前端控制台实验的闲置网络；'
                 '若仍失败，请检查其他 Docker 项目占用的网络。')
COMPOSE_ERROR = ('Studio 无法调用 Docker Compose，实验容器尚未启动。'
                 '请检查启动 Studio 时的 DOCKER_CONFIG 和 Compose 插件安装，'
                 '确认同一环境中 docker compose version 可用后再新建实验。')


def check_docker_compose():
    """Check the same inherited CLI environment that Harbor will actually use."""
    try:
        result = subprocess.run(['docker', 'compose', 'version', '--short'],
                                capture_output=True, text=True, timeout=10)
    except (OSError, subprocess.SubprocessError) as error:
        raise RuntimeError(COMPOSE_ERROR) from error
    if result.returncode:
        raise RuntimeError(COMPOSE_ERROR)


def failure_message(root, job_id):
    agent_timeout = False
    for path in (root/'runs/harbor-jobs'/job_id).glob('*/exception.txt'):
        try:
            message = path.read_text(errors='replace')
        except OSError:
            continue
        if NETWORK_EXHAUSTED in message:
            return NETWORK_ERROR
        if ('docker compose' in message and
                ('unknown flag: --project-name' in message or
                 'unknown command: docker compose' in message)):
            return COMPOSE_ERROR
        agent_timeout = agent_timeout or 'AgentTimeoutError' in message
    # Prefer the environment's terminal state over a wrapper exception. Harbor
    # also calls a turn an AgentTimeoutError when the *run* budget runs out.
    for path in (root/'runs/harbor-jobs'/job_id).glob('*/artifacts/tmp/n2a-evidence/final_snapshot.json'):
        try:
            state = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
        if not isinstance(state, dict) or state.get('phase') != 'timeout':
            continue
        duration = ''
        for definition in (root/'runs/studio'/job_id/'input').glob('*/task.json'):
            try:
                limit = json.loads(definition.read_text()).get('execution', {}).get('timeoutMs')
                if type(limit) in {int, float} and limit > 0:
                    duration = f'（{limit / 60000:g} 分钟）'
            except (OSError, ValueError, AttributeError):
                pass
        return (f'实验总时限{duration}已到，阅读、等待确认和 Agent 处理时间均计入。'
                '已完成的操作和记录保留；未完成整轮实验，因此总评测为 0。请新建实验继续。')
    # Only read structured, status-only evidence written by the runtime relay.
    # Never echo a raw provider exception: it can contain credentials or prompts.
    # Only the most recent turn result explains the stop: in tasks that continue
    # after a failed turn, an earlier provider failure did not end the experiment.
    def written(path):
        try:
            return path.stat().st_mtime
        except OSError:
            return 0
    results = sorted((root/'runs/harbor-jobs'/job_id).glob('*/agent/n2a/*-result.json'), key=written, reverse=True)
    for path in results:
        try:
            completion = json.loads(path.read_text()).get('completion', {})
            code = completion.get('runtime', {}).get('providerError', {}).get('httpStatus')
        except (OSError, ValueError, AttributeError):
            continue
        if completion.get('outcome') == 'completed' or type(code) is not int:
            break
        if code in {500, 502, 503, 504}:
            return (f'模型服务暂不可用（HTTP {code}），有限重试后这一轮失败，实验已停止。'
                    '已完成的操作和记录保留；请在模型服务恢复后新建实验重试。')
        if code == 429:
            return '模型服务限流（HTTP 429），有限重试后这一轮失败，实验已停止。记录保留；请稍后新建实验重试。'
        if code in {401, 402, 403}:
            return f'模型服务拒绝访问（HTTP {code}）。请检查模型权限、凭据或余额后新建实验。'
        break
    if agent_timeout:
        return ('Agent 单轮处理超时，实验已结束。已完成的操作和记录保留；'
                '请查看该轮记录，或新建实验重试。')
    return 'Harbor failed; inspect the recorded launch log.'


def terminal_projects(root):
    projects = set()
    for path in (root/'runs/studio').glob('*/job.json'):
        try:
            job = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
        if job.get('status') not in {'finished', 'failed', 'stopped'}:
            continue
        for trial in (root/'runs/harbor-jobs'/path.parent.name).glob('*'):
            if trial.is_dir() and (trial/'config.json').is_file():
                projects.update({trial.name.lower()+'__env', trial.name.lower()+'__verifier__trial'})
    return projects


def cleanup_idle_networks(root, *, warn=None):
    """Best-effort maintenance must not prevent a new experiment from starting."""
    removed = []
    try:
        _cleanup_idle_networks(root, removed, time.monotonic() + CLEANUP_BUDGET_SECONDS)
    except (subprocess.SubprocessError, OSError, ValueError) as error:
        # A failed query never proves that a network is idle. Stop this pass;
        # do not retry every old network while Docker is unresponsive.
        message = ('Skipped remaining idle-network cleanup after '
                   f'{type(error).__name__}; unverified networks were kept. '
                   'Continuing experiment startup.')
        (warn or log.warning)(message)
    return removed


def _cleanup_idle_networks(root, removed, deadline):
    def timeout(limit):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError('Idle-network cleanup time budget exhausted')
        return min(limit, remaining)

    projects = terminal_projects(root)
    if not projects:
        return
    # Inspect labels locally: some Docker Desktop versions return HTTP 500 for
    # the network-list label filter even though unfiltered listing works.
    ids = subprocess.check_output(['docker', 'network', 'ls', '-q'], text=True, timeout=timeout(15)).split()
    for network_id in ids:
        result = subprocess.run(['docker', 'network', 'inspect', network_id],
                                capture_output=True, text=True, timeout=timeout(10))
        if result.returncode:
            continue  # Another cleanup may already have removed it.
        network = json.loads(result.stdout)[0]
        labels = network.get('Labels') or {}
        project = labels.get('com.docker.compose.project')
        if (project not in projects or network.get('Driver') != 'bridge'
                or network.get('Scope') != 'local' or network.get('Containers')
                or labels.get('com.docker.compose.network') != 'default'
                or network['Name'] != project+'_default'):
            continue
        # Stopped containers have no active endpoints. Never disconnect a live
        # container, including one the user manually restarted from an old run.
        running = subprocess.check_output(['docker', 'ps', '-q', '--filter',
                                          'label=com.docker.compose.project='+project], text=True, timeout=timeout(10))
        if running.strip():
            continue
        archive = root/'runs/network-cleanup'
        archive.mkdir(parents=True, exist_ok=True)
        record = archive/(uuid.uuid4().hex+'.json')
        record.write_text(json.dumps({'network': network, 'removed': False}, indent=2))
        # No force: Docker rejects removal if an endpoint appeared after inspect.
        result = subprocess.run(['docker', 'network', 'rm', network['Id']],
                                capture_output=True, text=True, timeout=timeout(10))
        if not result.returncode:
            removed.append(network['Name'])
            record.write_text(json.dumps({'network': network, 'removed': True}, indent=2))
