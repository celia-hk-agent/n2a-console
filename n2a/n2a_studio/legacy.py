"""Read-only access to archived experiments created before JSON run storage."""
from contextlib import closing
import json
import sqlite3


def read_checkpoint(path, seq):
    with closing(sqlite3.connect(path.resolve().as_uri() + '?mode=ro', uri=True)) as connection:
        row = connection.execute('SELECT payload FROM event_snapshots WHERE seq=?', (seq,)).fetchone()
    return {'seq': seq, **json.loads(row[0])} if row else None
