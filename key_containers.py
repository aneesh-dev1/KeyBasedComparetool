"""Saved ignore-key containers: creating them, editing them with a reason, and the history of those edits."""
import json
import time
import uuid

from compare import validate_scope

# Each history entry lists at most this many added and removed keys; the counts are always exact.
LISTED_KEYS = 500


def container_keys(values, width):
    """The distinct keys in a container's text, as readable labels."""
    _, keys = validate_scope([str(i) for i in range(width)], [], [], values)
    return {' / '.join(json.loads(key)) if width == 1 else json.dumps(json.loads(key), ensure_ascii=False) for key in keys}


def snapshot(item):
    """What a comparison keeps of a container: the keys and reason it ran with, not the edit history."""
    return {name: value for name, value in item.items() if name != 'history'}


def _fields(data, items, current=None):
    for field in ('name', 'reason', 'values'):
        if not isinstance(data.get(field), str) or not data[field].strip():
            raise ValueError('Container name, reason and key values are required')
    name, reason = data['name'].strip(), data['reason'].strip()
    if len(name) > 100 or len(reason) > 2000:
        raise ValueError('Use up to 100 characters for the name and 2,000 for the reason')
    if any(item is not current and item['name'].casefold() == name.casefold() for item in items):
        raise ValueError('A container with this name already exists')
    width = int(data.get('key_width', 1))
    if not 1 <= width <= 2000:
        raise ValueError('Invalid number of key columns')
    return dict(name=name, reason=reason, values=data['values'], key_width=width), container_keys(data['values'], width)


def create(items, data):
    fields, _ = _fields(data, items)
    items.append(dict(id=uuid.uuid4().hex, **fields, history=[dict(action='created', at=time.time(), note=fields['reason'])]))


def edit(items, data):
    """Change a saved container in place. Every edit needs its own reason and records what it changed."""
    current = next((item for item in items if item['id'] == data.get('id')), None)
    if current is None:
        raise ValueError('That container no longer exists')
    note = data.get('change_reason')
    if not isinstance(note, str) or not note.strip():
        raise ValueError('Enter a reason for this change')
    if len(note) > 2000:
        raise ValueError('Use up to 2,000 characters for the reason for this change')
    history = current.get('history', [])
    # An editor opened before someone else's save must not silently undo it.
    if data.get('revision') is not None and data['revision'] != len(history):
        raise ValueError('This container was changed since you opened it. Reload the page and make your edit again.')
    fields, after = _fields(data, items, current)
    before = container_keys(current['values'], current['key_width'])
    added, removed = sorted(after - before), sorted(before - after)
    entry = dict(action='edited', at=time.time(), note=note.strip())
    for name in ('name', 'reason'):
        if fields[name] != current[name]:
            entry[name] = dict(before=current[name], after=fields[name])
    if added or removed:
        entry['keys'] = dict(added=added[:LISTED_KEYS], removed=removed[:LISTED_KEYS],
                             added_count=len(added), removed_count=len(removed))
    if not {'name', 'reason', 'keys'} & entry.keys():
        raise ValueError('Nothing has changed. Edit the name, reason or keys first.')
    current.update(fields, history=[*history, entry])
