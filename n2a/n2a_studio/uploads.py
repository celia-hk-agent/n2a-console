"""Validate uploaded task archives without importing or executing their code."""
import io
from pathlib import Path, PurePosixPath
import stat
import tempfile
import uuid
import zipfile

from n2a_service.public import load_package

MAX_ZIP_BYTES = 20 * 1024 * 1024
MAX_EXPANDED_BYTES = 40 * 1024 * 1024
MAX_FILE_BYTES = 8 * 1024 * 1024
MAX_FILES = 200
MAX_PACKAGES = 20


def import_package(data, destination):
    if not data or len(data) > MAX_ZIP_BYTES:
        raise ValueError('任务包 ZIP 不能超过 20 MiB。')
    destination.mkdir(parents=True, exist_ok=True)
    if len(list(destination.glob('upload-*/task.json'))) >= MAX_PACKAGES:
        raise ValueError('当前浏览器最多保留 20 个上传任务包。')
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile as error:
        raise ValueError('请选择有效的任务包 ZIP 文件。') from error
    with archive, tempfile.TemporaryDirectory(prefix='.upload-', dir=destination) as temporary:
        staging = Path(temporary)
        if len(archive.infolist()) > MAX_FILES * 2:
            raise ValueError('ZIP 目录条目过多。')
        names, entries, total = set(), [], 0
        for info in archive.infolist():
            path = PurePosixPath(info.filename)
            if ('\\' in info.filename or ':' in info.filename or path.is_absolute()
                    or '..' in path.parts or not path.parts):
                raise ValueError('ZIP 包含非法文件路径。')
            mode = info.external_attr >> 16
            if stat.S_ISLNK(mode) or (stat.S_IFMT(mode) and not (stat.S_ISREG(mode) or stat.S_ISDIR(mode))):
                raise ValueError('ZIP 不支持符号链接或特殊文件。')
            if info.flag_bits & 1:
                raise ValueError('不支持加密 ZIP。')
            if '__MACOSX' in path.parts or path.name == '.DS_Store':
                continue
            if any(part.startswith('.') for part in path.parts):
                raise ValueError('任务包不能包含 .env、.git 等隐藏文件。')
            if info.is_dir():
                continue
            canonical = str(path).casefold()
            if canonical in names:
                raise ValueError('ZIP 包含重复文件路径。')
            names.add(canonical)
            total += info.file_size
            if len(names) > MAX_FILES or info.file_size > MAX_FILE_BYTES or total > MAX_EXPANDED_BYTES:
                raise ValueError('任务包超出限制：最多 200 个文件，单文件 8 MiB，解压后总计 40 MiB。')
            entries.append((info, path))
        tasks = [path for _, path in entries if path.name == 'task.json']
        if len(tasks) != 1 or len(tasks[0].parts) > 2:
            raise ValueError('ZIP 根目录或唯一的一级文件夹中必须包含一个 task.json。')
        package_root = tasks[0].parent
        for info, path in entries:
            if not path.is_relative_to(package_root):
                raise ValueError('所有任务文件必须位于 task.json 所在目录内。')
            target = staging/'archive'/path
            target.parent.mkdir(parents=True, exist_ok=True)
            try:
                with archive.open(info) as stream:
                    content = stream.read(MAX_FILE_BYTES + 1)
            except (zipfile.BadZipFile, NotImplementedError, RuntimeError) as error:
                raise ValueError('ZIP 文件损坏或压缩格式不受支持。') from error
            if len(content) != info.file_size or len(content) > MAX_FILE_BYTES:
                raise ValueError('ZIP 文件大小不匹配。')
            target.write_bytes(content)
        package = load_package(staging/'archive'/tasks[0])
        # Match the existing freezer: only task-declared inputs are executable.
        # README and bundled schemas may be present, but cannot replace contracts.
        frozen = staging/'validated'
        frozen.mkdir()
        for name, content in package['files'].items():
            target = frozen/name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
        task_id = 'upload-' + uuid.uuid4().hex
        frozen.rename(destination/task_id)
    return {'id': task_id, 'title': package['task']['title'], 'source': 'upload',
            'files': list(package['files']), 'bytes': sum(map(len, package['files'].values()))}
