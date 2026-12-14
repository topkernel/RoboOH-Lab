"""The minimal TensorBoard event reader, exercised on event files written by hand.

The encoder below builds the same bytes the TensorBoard writers produce (TFRecord framing plus
Event/Summary/Value protobufs), so the reader is tested against the format rather than against
its own output.
"""

from __future__ import annotations

import struct
from pathlib import Path

from robooh_lab.metrics.tfrecord import canonical_tag, event_files, parse_event, read_scalars


def _varint(value: int) -> bytes:
    out = bytearray()
    while True:
        byte = value & 0x7F
        value >>= 7
        if value:
            out.append(byte | 0x80)
        else:
            out.append(byte)
            return bytes(out)


def _field(number: int, wire: int, payload: bytes) -> bytes:
    if wire == 2:  # length-delimited: the length is itself a varint in front of the bytes
        payload = _varint(len(payload)) + payload
    return _varint((number << 3) | wire) + payload


def event_bytes(step: int, wall_time: float, scalars: list[tuple[str, float]]) -> bytes:
    summary = b"".join(
        _field(1, 2, _field(1, 2, tag.encode()) + _field(2, 5, struct.pack("<f", value)))
        for tag, value in scalars
    )
    return _field(1, 1, struct.pack("<d", wall_time)) + _field(2, 0, _varint(step)) + _field(5, 2, summary)


def record(payload: bytes) -> bytes:
    return struct.pack("<Q", len(payload)) + struct.pack("<I", 0) + payload + struct.pack("<I", 0)


def write(path: Path, *events: bytes, torn: bytes = b"") -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "wb") as handle:
        for event in events:
            handle.write(record(event))
        handle.write(torn)


def test_parse_event_reads_wall_time_step_and_scalars() -> None:
    payload = event_bytes(7, 1.5e9, [("Train/mean_reward", 1.25), ("Loss/value", -0.5)])
    wall_time, step, scalars = parse_event(payload)
    assert (wall_time, step) == (1.5e9, 7)
    assert scalars == [("Train/mean_reward", 1.25), ("Loss/value", -0.5)]


def test_unknown_fields_are_skipped(tmp_path: Path) -> None:
    # A writer that also fills the newer `tensor` field (8) or `metadata` (9) must not break reads.
    extra = _field(8, 2, b"\x08\x01") + _field(9, 2, b"some metadata") + _field(100, 0, _varint(5))
    value = _field(1, 2, b"Train/loss") + extra + _field(2, 5, struct.pack("<f", 0.75))
    payload = _field(2, 0, _varint(3)) + _field(5, 2, _field(1, 2, value))
    _, step, scalars = parse_event(payload)
    assert (step, scalars) == (3, [("Train/loss", 0.75)])


def test_read_scalars_returns_points_and_new_offset(tmp_path: Path) -> None:
    path = tmp_path / "events.out.tfevents.1"
    write(path, event_bytes(0, 1.0, [("Loss/value", 1.0)]), event_bytes(1, 2.0, [("Train/reward", 2.0)]))
    points, offset = read_scalars(path)
    assert [(p.step, p.tag, p.value) for p in points] == [(0, "Loss/value", 1.0), (1, "Train/reward", 2.0)]
    assert offset == path.stat().st_size
    assert read_scalars(path, offset) == ([], offset)


def test_incremental_reading_picks_up_appended_records(tmp_path: Path) -> None:
    path = tmp_path / "events.out.tfevents.1"
    write(path, event_bytes(0, 1.0, [("Loss/value", 1.0)]))
    first, offset = read_scalars(path)
    with open(path, "ab") as handle:
        handle.write(record(event_bytes(1, 2.0, [("Loss/value", 0.5)])))
    second, offset2 = read_scalars(path, offset)
    assert len(first) == 1 and len(second) == 1
    assert second[0].step == 1 and offset2 > offset


def test_torn_trailing_record_is_left_for_the_next_read(tmp_path: Path) -> None:
    path = tmp_path / "events.out.tfevents.1"
    whole = event_bytes(0, 1.0, [("Loss/value", 1.0)])
    write(path, whole, torn=record(event_bytes(1, 2.0, [("Loss/value", 0.5)]))[:-3])
    points, offset = read_scalars(path)
    assert [p.step for p in points] == [0]
    assert offset == len(record(whole))
    assert offset < path.stat().st_size


def test_incomplete_header_only_is_ignored(tmp_path: Path) -> None:
    path = tmp_path / "events.out.tfevents.1"
    write(path, torn=b"\x10\x00")
    assert read_scalars(path) == ([], 0)


def test_event_files_are_found_recursively_and_sorted(tmp_path: Path) -> None:
    write(tmp_path / "run" / "a" / "events.out.tfevents.2", event_bytes(0, 1.0, []))
    newest = tmp_path / "run" / "events.out.tfevents.9"
    write(newest, event_bytes(0, 1.0, []))
    (tmp_path / "run" / "unrelated.txt").write_text("x")
    found = event_files(tmp_path / "run")
    assert found == [tmp_path / "run" / "a" / "events.out.tfevents.2", newest]
    assert event_files(tmp_path / "missing") == []


def test_tag_normalisation() -> None:
    assert canonical_tag("Train/mean_reward") == "train/mean_reward"
    assert canonical_tag("Perf/Total FPS") == "perf/total_fps"
    assert canonical_tag("  Loss/functional  ") == "loss/functional"
