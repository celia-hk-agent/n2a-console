"""Local test studio: launch real Harbor trials and inspect/proxy their N2A service."""
import argparse
from copy import deepcopy
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import html
import mimetypes
import os
from pathlib import Path
import re
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
from urllib.parse import urlsplit, unquote, parse_qs
import uuid

from n2a_protocol.client import N2AClient
from n2a_service.public import load_package, read_frozen_checkpoint, CALENDAR_READS, PHONE_READS, reference_catalog, routes, fictional_number
from n2a_studio.legacy import read_checkpoint
from n2a_studio.maintenance import check_docker_compose, cleanup_idle_networks, failure_message
from n2a_studio.task_files import inspect_package
from n2a_studio.trajectory import read_model_turns
from n2a_studio.visitors import visitor, cookie_header, public_job
from n2a_studio.uploads import import_package, MAX_ZIP_BYTES
from n2a_studio.voice_phone import VoicePhone
from n2a_studio.http_body import discard_unread_body
from n2a_orchestrator.external_planner import ExternalPlanners, MODES as PLANNER_MODES, new_token as planner_token
from n2a_studio.deployment import public_origin, trusted_proxy
from integrations.harbor.public import catalog, ACTION_PARAMS, read_native_context, export, read_settings

ROOT = Path(__file__).resolve().parents[1]
READS = {'system.info', 'wechat.contacts.list', 'wechat.chats.list', 'wechat.messages.list', 'wechat.moments.list', 'email.messages.list', 'agent.proposals.list', 'agent.proposals.get', 'agent.followups.list', 'notifications.list'}
READS.update(CALENDAR_READS)
READS.update(PHONE_READS)
READS.add('script.plans')
CONTROL = {'operator.rollback', 'user.ctrip.request', 'user.sms.send', 'user.phone.dial', 'user.phone.hangup', 'user.phone.answer', 'scenario.start', 'scenario.next', 'scenario.pause', 'agent.proposals.decide', 'debug.event', 'debug.api', 'phone.api', 'run.finish', 'user.message.send', 'user.message.submit', 'user.wechat.read', 'script.await.configure', 'script.await.skip', 'script.pacing.proceed'}
ACTIVE = {'preparing', 'running', 'stopping'}
CLOCK_MODES = {'realtime', 'demo'}
PLAY_TIMEOUT_MS = 30 * 60 * 1000


class CapacityError(ValueError):
    pass


def redact(message, settings):
    for key in ('OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'DEEPSEEK_API_KEY', 'N2A_SIM_USER_API_KEY', 'N2A_JUDGE_API_KEY', 'N2A_NPC_API_KEY', 'N2A_SCHEDULER_API_KEY'):
        if settings.get(key):
            message = message.replace(settings[key], '[redacted]')
    return message


class Studio:
    def __init__(self, args):
        self.args = args
        self.settings = read_settings(args.env_file, validate=False)
        self.folder = self.data_root / 'runs/studio'
        self.folder.mkdir(parents=True, exist_ok=True)
        self.jobs, self.processes = {}, {}
        self.lock = threading.RLock()
        self.voice = VoicePhone(self.data_root/'runs/private/voice', getattr(args, 'voice_port', 3211))
        self.planners = ExternalPlanners(self.folder, getattr(args, 'planner_python', None), getattr(args, 'planner_model', None),
                                         getattr(args, 'planner_effort', None), save=self.save)
        for path in self.folder.glob('*/job.json'):
            job = json.loads(path.read_text())
            self.jobs[job['id']] = job
            if job['status'] == 'failed' and job.get('error') == 'Harbor failed; inspect the recorded launch log.':
                job['error'] = failure_message(self.data_root, job['id'])
            if job['status'] in ACTIVE:
                threading.Thread(target=self._stop_job if job.get('stopRequested') else self.recover, args=(job,), daemon=True).start()

    @property
    def data_root(self):
        """Directory whose runs/ holds jobs, Harbor trials and private voice state."""
        return Path(getattr(getattr(self, 'args', None), 'data_root', None) or ROOT)

    def recover(self, job):
        """A studio restart must not abandon an active Harbor process or block forever."""
        if job.get('planner') == 'external':
            # The scoped token deliberately was not persisted. A surviving detached
            # worker may still be running; do not start a duplicate or claim it stopped.
            self.planners.status(job, 'unmanaged', 'Studio restarted; external planner supervision was lost. Start a new experiment to restore supervision.')
        while True:
            if job.get('stopRequested'):
                return
            result_path = self.data_root/'runs/harbor-jobs'/job['id']/'result.json'
            try:
                result = json.loads(result_path.read_text())
            except (OSError, ValueError):
                result = {}
            if result.get('finished_at'):
                stats = result['stats']
                failed = stats.get('n_errored_trials') or stats.get('n_cancelled_trials') or stats.get('n_completed_trials', 0) < result.get('n_total_trials', 1)
                with self.lock:
                    if job.get('stopRequested'):
                        return
                    job.update(status='failed' if failed else 'finished', finishedAt=int(time.time()*1000))
                    if failed:
                        job['error'] = failure_message(self.data_root, job['id'])
                    self.save(job)
                return
            pid = job.get('launcherPid')
            command = subprocess.run(['ps', '-p', str(pid or 0), '-o', 'command='], capture_output=True, text=True).stdout
            if 'run_n2a_harbor.py' not in command or job['id'] not in command:
                with self.lock:
                    if job.get('stopRequested'):
                        return
                    job.update(status='failed', error='Frontend Console was interrupted before Harbor completed; inspect saved logs.', finishedAt=int(time.time()*1000))
                    self.save(job)
                return
            time.sleep(2)

    def save(self, job):
        with self.lock:
            path = self.folder / job['id'] / 'job.json'
            temp = path.with_suffix('.tmp')
            temp.write_text(json.dumps(job, ensure_ascii=False, indent=2))
            temp.replace(path)

    def task(self, task_id, owner_id=None):
        if not isinstance(task_id, str) or not re.fullmatch(r'[A-Za-z0-9_-]+', task_id):
            raise ValueError('Invalid task ID')
        if task_id.startswith('upload-'):
            if not owner_id:
                raise PermissionError('上传任务仅供其所属浏览器访客使用。')
            path = self.folder.parent/'uploads'/owner_id/task_id
            if not (path/'task.json').is_file():
                raise PermissionError('上传任务不存在或不属于当前浏览器访客。')
            return path
        path = ROOT / 'task_packages' / task_id
        if not path.resolve().is_relative_to(ROOT / 'task_packages'):
            raise ValueError('Invalid task directory')
        return path

    def tasks(self, owner_id=None):
        result = [{'id': p.parent.name, 'title': json.loads(p.read_text())['title'], 'source': 'builtin'} for p in (ROOT/'task_packages').glob('*/task.json')]
        if owner_id:
            result += [{'id': p.parent.name, 'title': json.loads(p.read_text())['title'], 'source': 'upload'}
                       for p in (self.folder.parent/'uploads'/owner_id).glob('upload-*/task.json')]
        return result

    def upload(self, data, owner_id):
        with self.lock:
            return import_package(data, self.folder.parent/'uploads'/owner_id)

    def launch_options(self):
        openai = self.settings.get('MODEL_NAME', 'gpt-5.6-sol')
        default = 'deepseek-flash'
        codex = self.settings.get('CODEX_MODEL', openai)
        openclaw = self.settings.get('OPENCLAW_MODEL', openai)
        claude = self.settings.get('CLAUDE_MODEL', 'claude-sonnet-4-6')
        models = list(dict.fromkeys([openai, 'deepseek-flash', 'deepseek-v4-pro', 'gpt-6-astra', 'gpt-5.6-sol', 'gpt-5.6-terra', 'gpt-5.6-luna', 'claude-opus-5-5', 'gemini-3.8-flash']))
        agents = [
            {'id': 'hermes', 'label': 'Hermes', 'model': default, 'models': models},
            {'id': 'codex', 'label': 'Codex', 'model': codex, 'models': list(dict.fromkeys([codex, *models]))},
            {'id': 'claude-code', 'label': 'Claude Code', 'model': claude, 'models': list(dict.fromkeys([claude, 'claude-opus-5-5', 'claude-sonnet-4-6', 'claude-opus-4-6', 'claude-haiku-4-5-20251001']))},
            {'id': 'openclaw', 'label': 'OpenClaw', 'model': openclaw, 'models': list(dict.fromkeys([openclaw, *models]))},
        ]
        return {'agent': 'hermes', 'agents': agents, 'model': default, 'models': models}

    def capacity(self):
        with self.lock:
            active = sum(j['status'] in ACTIVE for j in self.jobs.values())
            limit = getattr(self.args, 'max_active_jobs', 10)
            return {'active': active, 'limit': limit, 'available': max(0, limit - active)}

    def visible_jobs(self, owner_id):
        with self.lock:
            return [public_job(deepcopy(j)) for j in sorted(self.jobs.values(), key=lambda j:j['createdAt'], reverse=True)
                    if j.get('ownerId') == owner_id]

    def authorize(self, job_id, owner_id):
        # Unknown, legacy and another visitor's jobs all have the same response.
        job = self.jobs.get(job_id)
        if not job or job.get('ownerId') != owner_id:
            raise PermissionError('此实验不属于当前浏览器访客，请从“我的实验”选择或新建实验。')

    def allocate_port(self):
        # An export may still be preparing when a second request arrives. Those
        # ports are not listening yet, but remain reserved in the job registry.
        reserved = {j['port'] for j in self.jobs.values() if j['status'] in ACTIVE and 'port' in j}
        for _ in range(128):
            with socket.socket() as sock:
                sock.bind(('127.0.0.1', 0))
                port = sock.getsockname()[1]
            if port not in reserved:
                return port
        raise RuntimeError('No available experiment service port')

    def package(self, task_id=None, job_id=None, file_path=None, owner_id=None):
        if job_id:
            job = self.get_job(job_id)
            root = self.folder/job['id']/'input'/job['taskId']
        else:
            root = self.task(task_id, owner_id)
        return {**inspect_package(root, file_path), 'source': 'frozen' if job_id else 'task',
                'taskId': job['taskId'] if job_id else task_id, 'jobId': job_id}

    def launch(self, params, owner_id=None, allow_real_phone=False, *, source_task=None, restore_seed=None):
        with self.lock:
            capacity = self.capacity()
            if not capacity['available']:
                raise CapacityError(f"并发实验已达上限（{capacity['limit']} 个），请等待实验结束后重试。")
            options = self.launch_options()
            agent = params.get('agent', options['agent'])
            selected = next((a for a in options['agents'] if a['id'] == agent), None)
            model = params.get('model', selected['model'] if selected else options['model'])
            if agent not in [item['id'] for item in options['agents']]:
                raise ValueError('Unsupported agent')
            if model not in selected['models']:
                raise ValueError('Unsupported model')
            # UI identity is metadata, never a task capability or permission.
            ui_versions = json.loads((Path(__file__).resolve().parents[1] / 'phone/ui/registry.json').read_text())
            ui = next((item for item in ui_versions if item['id'] == params.get('uiVersion', 'original') and item.get('selectable', True)), None)
            if ui is None:
                raise ValueError('Unsupported UI version')
            if 'realPhone' in params:raise ValueError('Phone transport is defined by the task, not a launch option')
            task = source_task or self.task(params.get('taskId'), owner_id)
            package = load_package(task/'task.json')
            phone_routes=routes(package['initial'])
            explicit_real=any(r['transport']=='twilio-human' for r in phone_routes)
            if explicit_real and not allow_real_phone:
                raise PermissionError('Real phone routes require the local infrastructure host')
            if allow_real_phone and any(r['transport']=='npc' and not fictional_number(r['number']) for r in phone_routes):
                raise ValueError('电话 NPC 请使用八位相同数字的虚拟号码，例如 88888888。')
            if any(r['transport']=='twilio-human' and fictional_number(r['number']) for r in phone_routes):
                raise ValueError('八位相同数字仅供电话 NPC 使用。')
            # The local simulated phone has a general PSTN capability for every
            # task; provider readiness is checked before dialing, not at launch.
            real_phone=bool(allow_real_phone)
            start_mode = params.get('startMode', 'manual')
            policy = params.get('userPolicy', 'manual')
            debug = params.get('debug', False)
            if start_mode not in {'manual', 'auto'} or policy not in {'manual', 'inactive', 'approve', 'reject'} or type(debug) is not bool:
                raise ValueError('Invalid launch options')
            # Dynamic-script tasks are authored in script.yaml and paced by the demo clock by default.
            scripted = bool(package.get('script'))
            clock_mode = params.get('clockMode', 'demo' if scripted else 'realtime')
            if clock_mode not in CLOCK_MODES:
                raise ValueError('Invalid clock mode')
            if scripted and 'scenario' in params and params['scenario'] != package['scenario']:
                raise ValueError('动态剧本任务请修改 script.yaml')
            # EventScheduleAgent placement for script tasks: in the service, or a host worker (external).
            planner = params.get('planner', getattr(self.args, 'script_planner', 'service'))
            if planner not in PLANNER_MODES:
                raise ValueError('Invalid planner')
            job_id = 'studio-' + uuid.uuid4().hex[:12]
            directory = self.folder / job_id
            input_task = directory / 'input' / task.name
            for name, content in package['files'].items():
                dest = input_task/name
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(content)
            if 'scenario' in params and not scripted:
                content = json.dumps(params['scenario'], ensure_ascii=False)
                if len(content.encode()) > 65536:
                    raise ValueError('Scenario exceeds 64 KiB')
                (input_task/package['task']['scenario']).write_text(content)
            if restore_seed is None and (debug or start_mode == 'manual'):
                definition = json.loads((input_task/'task.json').read_text())
                # Manual Studio sessions include human reading/approval time.
                # Freeze this budget before export; task templates and automatic
                # benchmark runs retain their own deadlines and per-turn limits.
                execution = definition.setdefault('execution', {})
                execution['timeoutMs'] = max(execution.get('timeoutMs', 0), PLAY_TIMEOUT_MS)
                (input_task/'task.json').write_text(json.dumps(definition, ensure_ascii=False, indent=2))
            load_package(input_task/'task.json')
            port = self.allocate_port()
            job = {'id': job_id, 'taskId': task.name, 'title': package['task']['title'], 'status': 'preparing',
                   'createdAt': int(time.time()*1000), 'startMode': start_mode, 'debug': debug, 'userPolicy': policy,
                   'port': port, 'model': model, 'engine': agent, 'error': None,
                   'postTaskMs': 0 if debug else PLAY_TIMEOUT_MS, 'realPhone':real_phone, 'clockMode': clock_mode}
            if scripted:
                job['planner'] = planner
            job['ui'] = {key: ui[key] for key in ('id', 'revision', 'protocol')}
            if owner_id:
                job['ownerId'] = owner_id
            if restore_seed is not None:
                seed_file = directory/'rollback-seed.json'
                seed_file.touch(mode=0o600, exist_ok=False)
                seed_file.write_text(json.dumps(restore_seed, ensure_ascii=False))
                job['rollbackSource'] = {'runId': restore_seed['sourceRunId'], 'eventId': restore_seed['point']['eventId']}
            self.jobs[job_id] = job
            self.save(job)
            try:
                threading.Thread(target=self.run_job, args=(job, input_task), daemon=True).start()
            except Exception:
                job.update(status='failed', error='Could not start experiment worker')
                self.save(job)
                raise
            return public_job(deepcopy(job))

    def rollback(self, params, owner_id):
        """Freeze a settled parent and launch a separate continuation from its own input."""
        with self.lock:
            self.authorize(params.get('jobId'), owner_id)
            job = self.get_job(params['jobId'])
            event_id = params.get('eventId')
            if job.get('rollbackJob'):
                child = self.get_job(job['rollbackJob'])
                if child['rollbackSource']['eventId'] != event_id:
                    raise ValueError('原实验已回退，请在续跑实验中选择新的回退位置。')
                return public_job(deepcopy(child))
            if job['status'] != 'running' or job.get('stopRequested'):
                raise ValueError('只能回退服务仍可用的运行中实验。')
            if not self.capacity()['available']:
                raise CapacityError('回退需要一个空闲实验名额，请先停止其他闲置实验。')
            client = self.client(job)
            client.timeout = 15
            seed = client.call('scenario.rollback.prepare', {'eventId': event_id})
            try:
                trial = self.trial(job)
                turn_ids = {t['id'] for t in seed['point']['state']['turns']}
                trace_file = trial/'agent/n2a/tools.jsonl' if trial else None
                records = deepcopy(seed.get('toolRecords', []))
                if trace_file and trace_file.exists():
                    for line in trace_file.read_text().splitlines():
                        try:
                            row = json.loads(line)
                        except json.JSONDecodeError:
                            continue
                        if row.get('turnId') in turn_ids and row.get('type') == 'tool':
                            records.append({k: row[k] for k in ('turnId', 'name', 'arguments', 'response') if k in row})
                seed['toolRecords'] = records
                child = self.launch({'taskId': job['taskId'], 'agent': job['engine'], 'model': job['model'],
                    'startMode': 'manual', 'debug': job['debug'], 'userPolicy': job['userPolicy'],
                    'uiVersion': job.get('ui', {}).get('id', 'original'),
                    # Jobs recorded before clockMode existed were always exported in realtime.
                    'clockMode': job.get('clockMode', 'realtime'), **({'planner': job['planner']} if job.get('planner') else {})}, owner_id,
                    allow_real_phone=job.get('realPhone', False),
                    source_task=self.folder/job['id']/'input'/job['taskId'], restore_seed=seed)
            except BaseException:
                client.call('scenario.rollback.cancel')
                raise
            job['rollbackJob'] = child['id']
            self.save(job)
            self.stop(job['id'])
            return child

    def run_job(self, job, task):
        directory = self.folder/job['id']
        started = time.monotonic()
        def stage(name, since):
            elapsed = round(time.monotonic() - since, 3)
            job.setdefault('startupTimings', {})[name] = elapsed
            self.save(job)
            with (directory/'harbor.log').open('a') as output:
                output.write(f'[startup] {name}: {elapsed:.3f}s\n')
        def maintenance_warning(message):
            with (directory/'harbor.log').open('a') as output:
                output.write('[maintenance] ' + message + '\n')
            print(message, flush=True)
        try:
            check_docker_compose()
            stage('runtime_check', started)
            removed = cleanup_idle_networks(self.data_root, warn=maintenance_warning)
            stage('idle_network_cleanup', started)
            if removed:
                print(f"Released {len(removed)} idle networks from completed Frontend Console experiments", flush=True)
            exporting = time.monotonic()
            export(task, directory/'export', engine=job['engine'], hermes_source=ROOT.parent/'hermes-agent',
                   # The console already serves /mobile.html and projects API
                   # state into it. Do not rebuild the sidecar for UI-only edits.
                   frontend=None, ui_port=job['port'], user_policy=job['userPolicy'],
                   python_image_prefix=self.args.python_image_prefix, hermes_runtime_image=self.args.runtime_image,
                   start_mode=job['startMode'], debug=job['debug'], cache_images=True, user_input_mode='visual',
                   post_task_ms=job.get('postTaskMs', 0), audio_delivery='playback', real_phone=job.get('realPhone',False),
                   restore_seed=json.loads((directory/'rollback-seed.json').read_text()) if job.get('rollbackSource') else None, rollback_enabled=True, clock_mode=job.get('clockMode', 'realtime'))
            stage('task_export', exporting)
            stage('before_harbor', started)
            with (directory/'harbor.log').open('a') as output:
                # External planner: a per-experiment token, only in the launcher's and the worker's environments.
                external = job.get('planner') == 'external'
                token = planner_token() if external else None
                with self.lock:
                    if job.get('stopRequested'):
                        return
                    process = subprocess.Popen([sys.executable, str(ROOT/'scripts/dev/run_n2a_harbor.py'), '--task', str(directory/'export'),
                                            '--env-file', str(self.args.env_file), '--job-name', job['id'],
                                            '--agent', job['engine'], '--model', job['model'], '--keep',
                                            '--jobs-dir', str(self.data_root/'runs/harbor-jobs'),
                                            *(['--script-planner', 'external'] if external else [])],
                                           cwd=ROOT, stdout=output, stderr=subprocess.STDOUT, start_new_session=True,
                                           **({'env': {**os.environ, 'N2A_PLANNER_TOKEN': token}} if external else {}))
                    self.processes[job['id']] = process
                    job['launcherPid'] = process.pid
                    job['status'] = 'running'
                    self.save(job)
                if job.get('realPhone'):self.voice.agent.start(job,lambda:self.client(job))
                if external:
                    self.planners.start(job, lambda: self.client(job), token)
                status = process.wait()
            with self.lock:
                if job.get('stopRequested'):
                    return
                job['status'] = 'finished' if status == 0 else 'failed'
                job['finishedAt'] = int(time.time()*1000)
                if status:
                    job['error'] = failure_message(self.data_root, job['id'])
        except Exception as error:
            with self.lock:
                if not job.get('stopRequested'):
                    message = redact(str(error), self.settings)
                    job.update(status='failed', error=message)
        finally:
            if job.get('realPhone'):self.voice.agent.close_job(job['id'])
            if job.get('planner') == 'external':
                self.planners.stop(job)
            self.save(job)

    def get_job(self, job_id):
        if job_id not in self.jobs:
            raise ValueError('Unknown job')
        return self.jobs[job_id]

    def stop(self, job_id):
        with self.lock:
            job = self.get_job(job_id)
            if job['status'] not in ACTIVE:
                return deepcopy(job)
            if job['status'] == 'stopping' and not job.get('error'):
                return deepcopy(job)
            job.update(status='stopping', stopRequested=True, error=None)
            self.save(job)
            threading.Thread(target=self._stop_job, args=(job,), daemon=True).start()
            return deepcopy(job)

    def _stop_job(self, job):
        """Stop only this trial, preserving its last view, containers and run files."""
        if job.get('realPhone'):self.voice.agent.close_job(job['id'])
        if job.get('planner') == 'external':
            self.planners.stop(job)
        directory = self.folder/job['id']
        try:
            try:
                client = self.client(job)
                client.call('scenario.pause')
            except (OSError, RuntimeError, ValueError):
                pass
            try:
                self.client(job).call('run.abort')
            except (OSError, RuntimeError, ValueError):
                pass  # Older frozen services do not expose run.abort.
            detail = self.details(job['id'])
            (directory/'stopped-view.json').write_text(json.dumps(detail, ensure_ascii=False))
            # Interrupt Harbor first so it cannot create more containers after we stop them.
            rows = subprocess.check_output(['ps', '-eo', 'pid=,command='], text=True).splitlines()
            pids = []
            for row in rows:
                pid, _, command = row.strip().partition(' ')
                launcher = re.search(r'--job-name\s+' + re.escape(job['id']) + r'(?:\s|$)', command) and ('harbor run' in command or 'run_n2a_harbor.py' in command)
                compose = 'docker' in command and '--project-directory '+str(directory/'export/environment') in command
                if launcher or compose:
                    pids.append(int(pid))
            for pid in pids:
                try:
                    os.kill(pid, signal.SIGINT)
                except ProcessLookupError:
                    pass
            time.sleep(1)
            for pid in pids:
                command = subprocess.run(['ps', '-p', str(pid), '-o', 'command='], capture_output=True, text=True).stdout
                if job['id'] in command:
                    try:
                        os.kill(pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
            trial = self.trial(job)
            if trial:
                project = trial.name.lower() + '__env'
                ids = subprocess.check_output(['docker', 'ps', '-aq', '--filter', 'label=com.docker.compose.project='+project], text=True, timeout=10).split()
                if ids:
                    subprocess.run(['docker', 'stop', '--time', '3', *ids], check=True, capture_output=True, timeout=20)
                    for cid in ids:
                        service = subprocess.check_output(['docker', 'inspect', cid, '--format', '{{index .Config.Labels "com.docker.compose.service"}}'], text=True, timeout=5).strip()
                        if service == 'n2a':
                            destination = directory/'stopped-runs'
                            destination.mkdir(exist_ok=True)
                            subprocess.run(['docker', 'cp', cid+':/data/runs/.', str(destination)], check=True, capture_output=True, timeout=20)
            job.update(status='stopped', finishedAt=int(time.time()*1000), error=None)
        except Exception as error:
            job.update(status='stopping', error='Stop failed; retry: ' + redact(str(error), self.settings))
        finally:
            self.save(job)

    def trial(self, job):
        root = self.data_root/'runs/harbor-jobs'/job['id']
        return next((p for p in root.glob('*') if p.is_dir() and (p/'config.json').is_file()), None)

    def client(self, job, timeout=3):
        access = json.loads((self.folder/job['id']/'export/operator-access.json').read_text())
        client = N2AClient(f"http://127.0.0.1:{job['port']}", token=access['operatorToken'], timeout=timeout)
        client.run_id = client.request('/api/n2a/session')['runId']
        trial = self.trial(job)
        if trial:
            try:
                expected = json.loads((trial/'agent/n2a/run.json').read_text()).get('runId')
            except FileNotFoundError:
                expected = None  # The agent has not recorded its runtime yet.
            if expected and expected != client.run_id:
                # Harbor's separate verifier may briefly reuse this service port.
                # Read saved evidence instead of displaying or controlling its fresh run.
                raise RuntimeError('Service belongs to a different trial runtime')
        return client

    def context_artifacts(self, job):
        """Read runtime evidence only; never reconstruct a prompt from current source."""
        trial = self.trial(job)
        result = {}
        if trial:
            logs = trial/'agent/n2a'
            for filename, key in [('initial-context.json', 'agentContext'), ('tools.json', 'agentTools')]:
                try:
                    result[key] = json.loads((logs/filename).read_text())
                except (OSError, ValueError):
                    pass  # Older trials or an artifact still being written.
            if (logs/'system-context.md').is_file():
                result['systemContext'] = (logs/'system-context.md').read_text()
            native = read_native_context(trial/'agent', job.get('engine', 'hermes'))
            if native:
                result['agentNativeContext'] = native
        return result

    def compiled_scenario(self, job_id, entry):
        """A script task's scenario is compiled from its frozen input; compile once per job."""
        cache = self.__dict__.setdefault('scenarios', {})
        if job_id not in cache:
            try:
                cache[job_id] = load_package(entry)['scenario']
            except Exception:
                return None  # Display only; launch already validated this frozen input.
        return deepcopy(cache[job_id])

    def details(self, job_id):
        job = self.get_job(job_id)
        result = {'job': deepcopy(job), 'state': None, 'traces': [], 'checkpoints': [], 'live': False, 'scenario': None}
        trial = self.trial(job)
        model_turns = read_model_turns(trial/'agent/n2a') if trial else {}
        result['modelTurns'] = model_turns
        directory = self.folder/job_id
        saved = directory/'stopped-view.json'
        if job['status'] == 'stopped' and saved.exists():
            result.update(json.loads(saved.read_text()), job=deepcopy(job), live=False)
            result['modelTurns'] = model_turns or result.get('modelTurns', {})
            result.update(self.context_artifacts(job))
            if result['state']:
                result['state'].update(readOnly=True, phase='failed', auto=False, error='Stopped by operator')
            return result
        scenario = directory/'input'/job['taskId']/'scenario.json'
        entry = directory/'input'/job['taskId']/'task.json'
        if entry.exists():
            result['task'] = json.loads(entry.read_text())
            if result['task'].get('script'):
                scenario = None
                result['scenario'] = self.compiled_scenario(job_id, entry)
            else:
                scenario = entry.parent/result['task']['scenario']
        if scenario and scenario.exists():
            result['scenario'] = json.loads(scenario.read_text())
        evidence = trial/'artifacts/tmp/n2a-evidence' if trial else None
        # Finished trials have immutable evidence; their service may be closing.
        archived = job['status'] not in ACTIVE and evidence and (evidence/'final_snapshot.json').is_file()
        if not archived:
            try:
                client = self.client(job)
                result['state'] = client.call('system.snapshot')
                result['live'] = True
                if result['state'].get('scenarioResult'):
                    result['evaluation'] = result['state']['scenarioResult']
                result['audit'] = client.call('debug.audit')
                snapshots = client.call('events.snapshots', {'includeState': False})
                # Old frozen Services ignore includeState and return full rows.
                result['checkpoints'] = [{k:v for k,v in r.items() if k != 'state'} for r in snapshots]
            except (OSError, RuntimeError, ValueError):
                pass
        trial = self.trial(job)
        if trial:
            evidence = trial/'artifacts/tmp/n2a-evidence'
            if (evidence/'final_snapshot.json').exists() and not result['live']:
                result['state'] = json.loads((evidence/'final_snapshot.json').read_text())
                result['state']['readOnly'] = True
            if (evidence/'events/index.json').exists() and not result['live']:
                result['checkpoints'] = json.loads((evidence/'events/index.json').read_text())
            if (evidence/'audit.jsonl').exists() and not result['live']:
                result['audit'] = [json.loads(line) for line in (evidence/'audit.jsonl').read_text().splitlines() if line]
            if (evidence/'result.json').exists():
                result['evaluation'] = json.loads((evidence/'result.json').read_text())
            if not result['live'] and (evidence/'playground-state.json').is_file():
                continuation = json.loads((evidence/'playground-state.json').read_text())
                result['state'] = {**continuation['state'], 'readOnly': True}
                result['audit'] = continuation['audit'][-500:]
                result['checkpoints'] = [{k:v for k,v in row.items() if k != 'state'} for row in continuation['eventSnapshots']]
            trace = trial/'agent/n2a/tools.jsonl'
            if trace.exists():
                for line in trace.read_text().splitlines():
                    try:
                        result['traces'].append(json.loads(line))
                    except json.JSONDecodeError:
                        pass
        result.update(self.context_artifacts(job))
        log = directory/'harbor.log'
        result['launchLog'] = log.read_text()[-16000:] if log.exists() else ''
        result['launchLog'] = redact(result['launchLog'], self.settings)
        return result

    def call(self, params):
        job = self.get_job(params.get('jobId'))
        method = params.get('method')
        if method not in READS | CONTROL:
            raise ValueError('This API is not exposed in the studio')
        include_state = params.get('includeState', False)
        if type(include_state) is not bool:
            raise ValueError('includeState must be a boolean')
        if method=='user.phone.hangup' and job.get('realPhone'):
            if job['status']!='running' or job.get('stopRequested'):
                raise ValueError('This experiment is not live')
            self.voice.agent.force_hangup(job['id'],params.get('params',{}).get('callId'),job['ownerId'])
        client = self.client(job, timeout=15 if method in CONTROL else 3)
        result = client.call(method, params.get('params', {}))
        client.timeout = 3
        if not include_state:
            return result
        # A successful action must not wait for trajectories, context, audit or
        # checkpoint enumeration. Reuse the validated client and return the phone.
        phone = {'job': deepcopy(job), 'state': None, 'live': False}
        try:
            phone.update(state=client.call('system.snapshot'), live=True)
        except (OSError, RuntimeError, ValueError):
            # The action already succeeded. Preserve its result; normal polling
            # can restore the phone without encouraging a duplicate write.
            pass
        return {'result': result, 'phone': phone}

    def checkpoint(self, job_id, seq):
        job = self.get_job(job_id)
        if type(seq) is not int or seq < 1:
            raise ValueError('Invalid checkpoint')
        trial = self.trial(job)
        continuation = trial/'artifacts/tmp/n2a-evidence/playground-state.json' if trial else None
        if job['status'] not in ACTIVE and continuation and continuation.is_file():
            row = next((r for r in json.loads(continuation.read_text())['eventSnapshots'] if r['seq'] == seq), None)
            if row:
                return row
        if job['status'] == 'stopped':
            folder = self.folder/job_id/'stopped-runs'
            for path in folder.glob('run-*/state.json'):
                row = read_frozen_checkpoint(path, seq)
                if row:
                    return row
            # Read-only support for experiments frozen before JSON storage.
            for path in folder.glob('run-*/n2a.sqlite'):
                row = read_checkpoint(path, seq)
                if row:
                    return row
        try:
            rows = self.client(job).call('events.snapshots', {'seq': seq})
            return next(r for r in rows if r['seq'] == seq)
        except (OSError, RuntimeError, ValueError, StopIteration):
            trial = self.trial(job)
            if not trial:
                raise ValueError('Checkpoint not available')
            folder = trial/'artifacts/tmp/n2a-evidence/events'
            index = json.loads((folder/'index.json').read_text())
            row = next(r for r in index if r['seq'] == seq)
            return json.loads((folder/row['json']).read_text())


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def visitor(self):
        owner, value = visitor(self.headers.get('Cookie'))
        self.visitor_cookie = cookie_header(value, secure=self.headers.get('X-Forwarded-Proto') == 'https') if value else None
        return owner

    def end_headers(self):
        if getattr(self, 'visitor_cookie', None):
            self.send_header('Set-Cookie', self.visitor_cookie)
            self.visitor_cookie = None
        super().end_headers()

    def send_json(self, code, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass  # The browser may cancel an in-flight poll while resetting.

    def local_voice_page(self):
        return trusted_proxy(self) or (self.client_address[0] in {'127.0.0.1', '::1'}
                and not any(self.headers.get(h) for h in ['Forwarded','X-Forwarded-For','X-Forwarded-Host','CF-Ray','CF-Connecting-IP']))

    def voice_api(self, path, post, payload, owner):
        phone = self.server.studio.voice
        if not self.local_voice_page(): raise PermissionError('真实电话仅供本机控制台使用。')
        phone.authorize(self.headers.get('X-N2A-Voice-Key', ''))
        route = path.removeprefix('/api/studio/voice/')
        if trusted_proxy(self) and route not in {'state','prepare','heartbeat','end'}:
            raise PermissionError('Phone infrastructure administration is host-local only')
        if route == 'state' and not post: return phone.status(owner)
        if route == 'numbers' and not post: return phone.numbers()
        if route == 'configure' and post: return phone.configure(payload)
        if route == 'reconnect' and post: phone.start_tunnel(); return phone.status(owner)
        if route == 'number' and post: return phone.select_number(payload.get('number'))
        if route == 'prepare' and post: return phone.prepare(owner, payload)
        if route == 'heartbeat' and post: return phone.heartbeat(owner, payload.get('callId'))
        if route == 'end' and post: return phone.end(owner, payload.get('callId'))
        raise ValueError('Unknown real-phone endpoint')

    def handle_api(self, post):
        body_consumed = False
        try:
            host = self.headers.get('Host', '')
            allowed = {f'127.0.0.1:{self.server.server_port}', f'localhost:{self.server.server_port}'}
            if host not in allowed:
                raise PermissionError('Loopback Host required')
            origin = self.headers.get('Origin')
            allowed_origins = {'http://'+h for h in allowed}
            allowed_origins.add('https://n2a.cynrix.org')
            if trusted_proxy(self):allowed_origins.add(public_origin())
            if origin and origin not in allowed_origins:
                raise PermissionError('Same-origin requests only')
            route = urlsplit(self.path)
            params = parse_qs(route.query)
            payload = {}
            if post and route.path == '/api/studio/uploads':
                if self.headers.get('Content-Type', '').split(';')[0] != 'application/zip':
                    raise ValueError('ZIP required')
                size = int(self.headers.get('Content-Length', 0))
                if not 0 < size <= MAX_ZIP_BYTES:
                    raise ValueError('任务包 ZIP 不能超过 20 MiB。')
                self.connection.settimeout(30)
                data = self.rfile.read(size)
                body_consumed = True
                if len(data) != size:
                    raise ValueError('任务包上传不完整。')
                return self.send_json(200, {'ok': True, 'data': self.server.studio.upload(data, self.visitor())})
            if post:
                if self.headers.get('Content-Type', '').split(';')[0] != 'application/json':
                    raise ValueError('JSON required')
                size = int(self.headers.get('Content-Length', 0))
                if not 0 < size <= 150000:
                    raise ValueError('Invalid request size')
                body = self.rfile.read(size)
                body_consumed = True
                payload = json.loads(body)
                if not isinstance(payload, dict):
                    raise ValueError('Object required')
            studio = self.server.studio
            path = route.path
            owner = self.visitor()
            if path.startswith('/api/studio/voice/'):
                result = self.voice_api(path, post, payload, owner)
                return self.send_json(200, {'ok': True, 'data': result})
            # Central gate covers every route that reads or mutates a job,
            # including frozen files, checkpoints, phone actions and stop.
            if path in {'/api/studio/job', '/api/studio/checkpoint'}:
                studio.authorize(params.get('id', [None])[0], owner)
            elif path in {'/api/studio/package', '/api/studio/package-file'} and params.get('jobId'):
                studio.authorize(params['jobId'][0], owner)
            elif path in {'/api/studio/call', '/api/studio/stop', '/api/studio/rollback'}:
                studio.authorize(payload.get('jobId'), owner)
            if path == '/api/studio/session' and not post:
                result = {'ready': True}
            elif path == '/api/studio/capacity' and not post:
                result = studio.capacity()
            elif path == '/api/studio/tasks' and not post:
                result = {'tasks': studio.tasks(owner), **studio.launch_options(),
                          'catalog': [method for method in reference_catalog() if not method.get('legacy')]}
            elif path == '/api/studio/task' and not post:
                package = load_package(studio.task(params['id'][0], owner)/'task.json')
                result = {'scenario': package['scenario'], 'task': package['task'], 'initialState': package['state']}
            elif path in {'/api/studio/package', '/api/studio/package-file'} and not post:
                result = studio.package(params.get('taskId', [None])[0], params.get('jobId', [None])[0],
                                        params['path'][0] if path.endswith('package-file') else None, owner_id=owner)
            elif path == '/api/studio/jobs':
                result = studio.launch(payload, owner, allow_real_phone=self.local_voice_page()) if post else studio.visible_jobs(owner)
            elif path == '/api/studio/job' and not post:
                result = studio.details(params['id'][0])
            elif path == '/api/studio/call' and post:
                result = studio.call(payload)
            elif path == '/api/studio/rollback' and post:
                result = studio.rollback(payload, owner)
            elif path == '/api/studio/stop' and post:
                result = studio.stop(payload.get('jobId'))
            elif path == '/api/studio/checkpoint' and not post:
                result = studio.checkpoint(params['id'][0], int(params['seq'][0]))
            else:
                return self.send_json(404, {'ok':False,'error':'Unknown endpoint'})
            if path in {'/api/studio/stop', '/api/studio/jobs'} and post:
                result = public_job(result)
            if path == '/api/studio/job':
                result['job'] = public_job(result['job'])
            if path == '/api/studio/call' and payload.get('includeState'):
                result['phone']['job'] = public_job(result['phone']['job'])
            self.send_json(200, {'ok':True,'data':result})
        except PermissionError as error:
            if post and not body_consumed:
                discard_unread_body(self, max_bytes=MAX_ZIP_BYTES)
            self.send_json(403, {'ok':False,'error':str(error)})
        except CapacityError as error:
            self.send_json(429, {'ok':False,'error':str(error), 'capacity': self.server.studio.capacity()})
        except Exception as error:
            message = redact(str(error), self.server.studio.settings)
            self.send_json(400, {'ok':False,'error':message[:1500]})

    def do_GET(self):
        if urlsplit(self.path).path.startswith('/api/'):
            return self.handle_api(False)
        root = ROOT/'dist-n2a'
        relative = unquote(urlsplit(self.path).path).lstrip('/') or 'studio.html'
        # Original MobileGym themes, widgets and App media use this same CDN path.
        # Serve the existing asset checkout without copying gigabytes into every trial.
        if relative.startswith('cdn/'):
            root = (ROOT/'mobilegym-data').resolve()
            relative = relative[len('cdn/'):]
        path = (root/relative).resolve()
        if not path.is_relative_to(root) or not path.is_file() or any(p.startswith('.') for p in Path(relative).parts):
            return self.send_json(404, {'ok':False,'error':'File not found'})
        body = path.read_bytes()
        if relative in {'studio.html', 'mobile.html'} and self.local_voice_page() and hasattr(self.server.studio, 'voice'):
            meta = '<meta name="n2a-voice-key" content="' + html.escape(self.server.studio.voice.local_key, quote=True) + '">'
            body = body.replace(b'</head>', meta.encode()+b'</head>')
        if relative == 'studio.html':
            self.visitor()
        self.send_response(200)
        if relative in {'studio.html', 'mobile.html'}:
            self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Type', mimetypes.guess_type(path)[0] or 'application/octet-stream')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        self.handle_api(True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=3200)
    parser.add_argument('--voice-port', type=int, default=3211, help='Loopback port for signed Twilio callbacks only')
    parser.add_argument('--env-file', type=Path, default=ROOT.parent/'.env')
    parser.add_argument('--data-root', type=Path, default=ROOT,
                        help='Directory whose runs/ holds Studio jobs, Harbor trials and voice state (default: this n2a checkout)')
    parser.add_argument('--runtime-image', default='n2a-hermes-runtime:local')
    parser.add_argument('--python-image-prefix', default='public.ecr.aws/docker/library/python')
    parser.add_argument('--max-active-jobs', type=int, default=10,
                        help='Maximum simultaneous preparing/running/stopping experiments (default: 10)')
    parser.add_argument('--script-planner', choices=PLANNER_MODES, default='service',
                        help='Default EventScheduleAgent placement for script tasks: in the service, or a host Claude Agent SDK worker')
    parser.add_argument('--planner-python', help='Python with claude-agent-sdk for the external worker (default: this one)')
    parser.add_argument('--planner-model', help='External worker model (default claude-sonnet-5-5)')
    parser.add_argument('--planner-effort', choices=['low', 'medium', 'high', 'xhigh', 'max'], help='External worker effort (default low)')
    args = parser.parse_args()
    if args.max_active_jobs < 1:
        parser.error('--max-active-jobs must be at least 1')
    if public_origin():
        if len(os.environ.get('N2A_PROXY_KEY',''))<32:
            parser.error('Set a private N2A_PROXY_KEY of at least 32 characters')
    with ThreadingHTTPServer(('127.0.0.1', args.port), Handler) as server:
        server.daemon_threads = True
        server.studio = Studio(args)
        server.studio.voice.start_server()
        def terminate(_signum, _frame): raise SystemExit(0)
        signal.signal(signal.SIGTERM, terminate)
        print(f'N2A 前端控制台: http://127.0.0.1:{args.port}/studio.html', flush=True)
        if not (ROOT/'mobilegym-data').is_dir():
            print('提示：没有找到 mobilegym-data/，手机的主题、壁纸和桌面小组件会 404。'
                  '按 README 的「数据」一节下载并解压到 n2a/mobilegym-data/。', flush=True)
        try:
            server.serve_forever()
        finally:
            server.studio.planners.close(list(server.studio.jobs.values()))
            server.studio.voice.close()


if __name__ == '__main__':
    main()
