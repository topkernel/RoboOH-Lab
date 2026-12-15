"""A minimal TensorBoard event-file reader.

rsl-rl (and so mjlab) writes scalars into `events.out.tfevents.*`. Pulling in the `tensorboard`
package for this would drag TensorFlow's protobuf stack into a backend that is otherwise light,
so this reads the two wire formats directly: TFRecord framing

    length (uint64 LE) | crc32(length) | payload | crc32(payload)

and the three protobuf messages involved: Event{wall_time=1, step=2, summary=5},
Summary{value=1}, Value{tag=1, simple_value=2}. Unknown fields are skipped, which is what makes
this forward-compatible with writers that also fill the newer `tensor` field.
"""

from __future__ import annotations

import struct
from dataclasses import dataclass
from pathlib import Path

HEADER = 12  # length + its crc
FOOTER = 4  # payload crc


@dataclass(frozen=True)
class Scalar:
    step: int
    tag: str
    value: float
    wall_time: float


def _varint(buf: memoryview, pos: int) -> tuple[int, int]:
    result = 0
    shift = 0
    while True:
        if pos >= len(buf):
            raise ValueError("truncated varint")
        byte = buf[pos]
        pos += 1
        result |= (byte & 0x7F) << shift
        if not byte & 0x80:
            return result, pos
        shift += 7


def _fields(buf: memoryview):
    """Yield (field_number, wire_type, value) for a protobuf message."""
    pos = 0
    end = len(buf)
    while pos < end:
        key, pos = _varint(buf, pos)
        number, wire = key >> 3, key & 7
        if wire == 0:
            value, pos = _varint(buf, pos)
        elif wire == 1:
            value, pos = bytes(buf[pos : pos + 8]), pos + 8
        elif wire == 2:
            length, pos = _varint(buf, pos)
            value, pos = bytes(buf[pos : pos + length]), pos + length
        elif wire == 5:
            value, pos = bytes(buf[pos : pos + 4]), pos + 4
        else:
            raise ValueError(f"unsupported wire type {wire}")
        if pos > end:
            raise ValueError("field runs past the message end")
        yield number, wire, value


def parse_event(payload: bytes) -> tuple[float, int, list[tuple[str, float]]]:
    """(wall_time, step, [(tag, simple_value), ...]) for one Event message.

    Three protobuf messages are nested here: Event{summary=5} -> Summary{value=1, repeated}
    -> Value{tag=1, simple_value=2}. Unknown fields at every level are skipped, which keeps the
    reader working with writers that also fill the newer `tensor` field.
    """
    wall_time, step, scalars = 0.0, 0, []
    for number, _wire, value in _fields(memoryview(payload)):
        if number == 1 and isinstance(value, bytes) and len(value) == 8:
            wall_time = struct.unpack("<d", value)[0]
        elif number == 2 and isinstance(value, int):
            step = value
        elif number == 5 and isinstance(value, bytes):
            for s_number, _s_wire, s_value in _fields(memoryview(value)):
                if s_number != 1 or not isinstance(s_value, bytes):
                    continue
                tag: str | None = None
                simple: float | None = None
                for v_number, _v_wire, v_value in _fields(memoryview(s_value)):
                    if v_number == 1 and isinstance(v_value, bytes):
                        tag = v_value.decode("utf-8", errors="replace")
                    elif v_number == 2 and isinstance(v_value, bytes) and len(v_value) == 4:
                        simple = struct.unpack("<f", v_value)[0]
                if tag is not None:
                    scalars.append((tag, simple if simple is not None else float("nan")))
    return wall_time, step, scalars


def read_scalars(path: Path, offset: int = 0) -> tuple[list[Scalar], int]:
    """Complete records from `offset` on, plus the offset just past the last one read.

    A writer part-way through a record leaves a torn tail; it is left for the next call by
    returning the offset at which that record begins.
    """
    scalars: list[Scalar] = []
    try:
        size = path.stat().st_size
        if offset >= size:
            return scalars, offset
        with open(path, "rb") as handle:
            handle.seek(offset)
            data = handle.read()
    except OSError:
        return scalars, offset
    view = memoryview(data)
    pos = 0
    while True:
        if len(view) - pos < HEADER:
            break
        (length,) = struct.unpack_from("<Q", view, pos)
        if length > 64 * 1024 * 1024 or len(view) - pos < HEADER + length + FOOTER:
            break
        payload = bytes(view[pos + HEADER : pos + HEADER + length])
        try:
            wall_time, step, found = parse_event(payload)
        except ValueError:
            # Not something we can read; skip the record rather than stall forever.
            pos += HEADER + length + FOOTER
            continue
        for tag, value in found:
            scalars.append(Scalar(step=step, tag=tag, value=value, wall_time=wall_time))
        pos += HEADER + length + FOOTER
    return scalars, offset + pos


def event_files(directory: Path) -> list[Path]:
    """Every TensorBoard event file under `directory`, oldest first."""
    if not directory.is_dir():
        return []
    return sorted(
        (p for p in directory.rglob("events.out.tfevents.*") if p.is_file()),
        key=lambda p: (p.stat().st_mtime, p.name),
    )


def canonical_tag(tag: str) -> str:
    """`Train/mean_reward` -> `train/mean_reward`; keeps the curve names readable and stable."""
    cleaned = tag.strip().replace(" ", "_")
    return cleaned.lower() if cleaned.isascii() else cleaned
