"""Read only task-declared inputs, including historical frozen packages."""
import json
from pathlib import Path


def inspect_package(root: Path, requested=None):
    root = root.resolve()

    def read(name):
        if not isinstance(name, str) or not name or Path(name).is_absolute():
            raise ValueError('Invalid task file')
        path = (root / name).resolve()
        if not path.is_relative_to(root) or not path.is_file():
            raise ValueError('Task file is missing or outside the package')
        if path.stat().st_size > 8 * 1024 * 1024:
            raise ValueError('Task file exceeds 8 MiB')
        return path.read_bytes()

    raw = read('task.json')
    task = json.loads(raw)
    # Dynamic-script tasks declare script.yaml instead of a scenario JSON.
    story = [('script', task['script'])] if task.get('script') else [('scenario', task['scenario'])]
    references = [('definition', 'task.json'), ('initial', task['environment']['initialState']),
                  *story, ('user', task['agentContext']['user']),
                  ('memory', task['agentContext']['memory'])]
    if task.get('evaluation'):
        references.append(('evaluation', task['evaluation']['script']))
    if requested is not None:
        if requested not in {name for _, name in references}:
            raise ValueError('File is not a declared task input')
        return {'path': requested, 'content': read(requested).decode('utf-8')}
    return {'task': task, 'files': [{'kind': kind, 'path': name, 'bytes': len(raw) if name == 'task.json' else len(read(name))}
                                  for kind, name in references]}
