from __future__ import annotations

import sys
from pathlib import Path

import pytest

# Ensure `app` is importable when running pytest from the repo root or backend.
BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))


class FakeQuery:
    def __init__(self, session: "FakeSession", entity: object) -> None:
        self.session = session
        self.entity = entity

    def filter(self, *args: object, **kwargs: object) -> "FakeQuery":
        return self

    def filter_by(self, **kwargs: object) -> "FakeQuery":
        return self

    def order_by(self, *args: object, **kwargs: object) -> "FakeQuery":
        return self

    def first(self):
        return self.session._first

    def one_or_none(self):
        return self.session._one_or_none

    def one(self):
        return self.session._one_or_none

    def all(self):
        return list(self.session._all)


class FakeSession:
    """Minimal stand-in for sqlalchemy.orm.Session for unit tests."""

    def __init__(self) -> None:
        self._first = None
        self._one_or_none = None
        self._all: list = []
        self._scalar = None
        self._get = None
        self.added: list = []
        self.committed = 0
        self.rolled_back = 0
        self.closed = False
        self.flushed = 0

    def query(self, entity: object) -> FakeQuery:
        return FakeQuery(self, entity)

    def scalar(self, *args: object, **kwargs: object):
        return self._scalar

    def get(self, entity: object, ident: object):
        return self._get

    def add(self, obj: object) -> None:
        self.added.append(obj)

    def add_all(self, objs) -> None:  # noqa: ANN001
        self.added.extend(list(objs))

    def commit(self) -> None:
        self.committed += 1

    def rollback(self) -> None:
        self.rolled_back += 1

    def flush(self) -> None:
        self.flushed += 1

    def close(self) -> None:
        self.closed = True


@pytest.fixture
def fake_session() -> FakeSession:
    return FakeSession()
