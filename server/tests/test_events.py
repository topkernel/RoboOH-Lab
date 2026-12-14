"""Event logs, cursor replay and SSE framing (design D9)."""

from __future__ import annotations

import asyncio

import pytest

from robooh_lab.events import SSE_HEARTBEAT, EventLog, parse_last_event_id, sse_frame


async def test_subscriber_replays_then_goes_live() -> None:
    log = EventLog()
    log.publish("status", {"n": 1})
    sub = log.subscribe(after=0)
    log.publish("status", {"n": 2})  # published between subscribe() and the first read
    stream = sub.events(heartbeat=3600)
    first = await asyncio.wait_for(stream.__anext__(), 1)
    second = await asyncio.wait_for(stream.__anext__(), 1)
    assert (first.seq, first.data) == (1, {"n": 1})
    assert (second.seq, second.data) == (2, {"n": 2})
    log.publish("status", {"n": 3})
    third = await asyncio.wait_for(stream.__anext__(), 1)
    assert third.seq == 3
    await stream.aclose()


async def test_replay_from_cursor_skips_already_seen() -> None:
    log = EventLog()
    for i in range(5):
        log.publish("metric", {"i": i})
    assert [e.seq for e in log.since(3)] == [4, 5]
    assert [e.data["i"] for e in log.since(4)] == [4]


async def test_ring_buffer_keeps_only_the_tail() -> None:
    log = EventLog(maxlen=3)
    for i in range(10):
        log.publish("log", {"i": i})
    assert [e.seq for e in log.since(0)] == [8, 9, 10]


async def test_slow_subscriber_is_disconnected_instead_of_silently_dropping() -> None:
    log = EventLog()
    sub = log.subscribe(maxsize=2)
    for i in range(5):
        log.publish("log", {"i": i})
    # It still receives what the ring buffer holds, then the stream ends instead of silently
    # skipping; the client reconnects with its last sequence number and loses nothing.
    stream = sub.events(heartbeat=0.01)
    received = []
    with pytest.raises(StopAsyncIteration):  # `async for` would swallow the end of the stream
        while True:
            received.append((await stream.__anext__()).data["i"])
    assert received == [0, 1, 2, 3, 4]


async def test_heartbeat_is_yielded_when_idle() -> None:
    log = EventLog()
    stream = log.subscribe().events(heartbeat=0.01)
    assert await asyncio.wait_for(stream.__anext__(), 1) is None
    await stream.aclose()


def test_sse_frame_carries_cursor_event_and_data() -> None:
    event = EventLog().publish("metric", {"step": 3, "name": "loss"})
    frame = sse_frame(event)
    assert frame.startswith("id: 1\nevent: metric\ndata: ")
    assert frame.endswith("\n\n")


def test_cursor_parsing_prefers_query_and_ignores_garbage() -> None:
    assert parse_last_event_id("7", None) == 7
    assert parse_last_event_id("7", "9") == 9
    assert parse_last_event_id("junk", None) == 0
    assert parse_last_event_id(None, None) == 0
    assert parse_last_event_id("-4", None) == 0
    assert SSE_HEARTBEAT.startswith(":")
