"""Per-stream event logs with cursor replay, and SSE encoding.

Every stream (a job, a RUA session, the ROS bridge, an evaluation) owns one EventLog: a
bounded ring buffer plus a monotonic sequence number. A subscriber that reconnects with
its last seen sequence gets everything newer from the buffer before going live, so a long
training run loses no chart points to a dropped connection (design D9).
"""

from __future__ import annotations

import asyncio
import json
import time
from collections import deque
from collections.abc import AsyncIterator
from dataclasses import dataclass
from typing import Any

STOP: Any = object()


def _json_default(value: Any) -> Any:
    if hasattr(value, "model_dump"):
        return value.model_dump()
    if hasattr(value, "isoformat"):
        return value.isoformat()
    return str(value)


@dataclass(slots=True, frozen=True)
class Event:
    seq: int
    type: str
    data: Any
    ts: float


class Subscription:
    """One subscriber's view of a log: replay first, then live frames.

    `events()` yields `None` as a heartbeat whenever nothing arrived for `heartbeat` seconds.
    If the subscriber falls behind and its queue overflows, the log closes it; the generator
    then ends and the transport reconnects with its last sequence number.
    """

    def __init__(self, log: EventLog, maxsize: int, after: int | None = None) -> None:
        self._log = log
        self._queue: asyncio.Queue[Any] = asyncio.Queue(maxsize=maxsize)
        self._closed = False
        # Subscribe before replaying so nothing published in between is missed; duplicates are
        # dropped by sequence number when they arrive on the queue.
        self._cursor = max(0, log.last_seq if after is None else after)
        log._attach(self)

    @property
    def cursor(self) -> int:
        return self._cursor

    def _offer(self, item: Any) -> bool:
        try:
            self._queue.put_nowait(item)
            return True
        except asyncio.QueueFull:
            return False

    def close(self) -> None:
        """End this subscription. Safe to call with a full queue: the generator checks the flag too."""
        self._closed = True
        self._log._detach(self)
        self._offer(STOP)

    async def events(self, heartbeat: float = 15.0) -> AsyncIterator[Event | None]:
        last = self._cursor
        for event in self._log.since(last):
            last = event.seq
            yield event
        while not self._closed:
            try:
                item = await asyncio.wait_for(self._queue.get(), timeout=heartbeat)
            except TimeoutError:
                yield None
                continue
            if item is STOP:
                return
            if item.seq <= last:
                continue
            last = item.seq
            self._cursor = last
            yield item


class EventLog:
    def __init__(self, maxlen: int = 5000) -> None:
        self._buf: deque[Event] = deque(maxlen=maxlen)
        self._seq = 0
        self._subs: set[Subscription] = set()

    @property
    def last_seq(self) -> int:
        return self._seq

    def publish(self, type_: str, data: Any) -> Event:
        self._seq += 1
        event = Event(seq=self._seq, type=type_, data=data, ts=time.time())
        self._buf.append(event)
        for sub in list(self._subs):
            if not sub._offer(event):
                sub.close()
        return event

    def since(self, after_seq: int) -> list[Event]:
        return [event for event in self._buf if event.seq > after_seq]

    def subscribe(self, maxsize: int = 256, after: int | None = None) -> Subscription:
        """A new subscription. `after` is the sequence to replay from; None means live events only."""
        return Subscription(self, maxsize=maxsize, after=after)

    def close(self) -> None:
        for sub in list(self._subs):
            sub.close()

    # Internal attach/detach, used by Subscription.
    def _attach(self, sub: Subscription) -> None:
        self._subs.add(sub)

    def _detach(self, sub: Subscription) -> None:
        self._subs.discard(sub)


def sse_frame(event: Event) -> str:
    data = json.dumps(event.data, ensure_ascii=False, default=_json_default)
    return f"id: {event.seq}\nevent: {event.type}\ndata: {data}\n\n"


SSE_HEARTBEAT = ": ping\n\n"

SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


def parse_last_event_id(header_value: str | None, query_value: str | None) -> int:
    """The cursor a (re)connecting client starts from: 0 when it sends nothing usable."""
    for raw in (query_value, header_value):
        if raw is None:
            continue
        try:
            return max(0, int(str(raw).strip()))
        except ValueError:
            continue
    return 0
