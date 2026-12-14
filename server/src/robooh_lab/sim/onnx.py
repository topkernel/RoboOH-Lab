"""A dependency-free writer for the tiny ONNX models the built-in scenes use.

The backend deliberately does not depend on `onnx` or `torch` (design §5.1), so the starter
policies, which are single linear layers, are serialized here by hand. Only the handful of
protobuf messages involved are encoded; anything larger should be exported by a real toolchain.

The bytes this writes are checked against the real `onnx` checker and ONNX Runtime by
`tests/test_onnx_roundtrip.py` when those packages happen to be importable; otherwise that test
is skipped and only the structural reader below verifies the layout.
"""

from __future__ import annotations

import struct
from collections.abc import Iterator, Sequence

FLOAT = 1
#: opset 13: `MatMul` and `Tanh` have had the same shape rules since well before it.
OPSET_VERSION = 13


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


def _read_varint(buf: bytes, pos: int) -> tuple[int, int]:
    value, shift = 0, 0
    while True:
        byte = buf[pos]
        pos += 1
        value |= (byte & 0x7F) << shift
        shift += 7
        if not byte & 0x80:
            return value, pos


def _field(number: int, wire: int, payload: bytes) -> bytes:
    return _varint((number << 3) | wire) + payload


def _varint_field(number: int, value: int) -> bytes:
    return _field(number, 0, _varint(value))


def _bytes_field(number: int, payload: bytes) -> bytes:
    return _field(number, 2, _varint(len(payload)) + payload)


def _floats_field(number: int, values: Sequence[float]) -> bytes:
    return b"".join(_field(number, 5, struct.pack("<f", v)) for v in values)


def _fields(buf: bytes) -> Iterator[tuple[int, int, int | bytes]]:
    """(field number, wire type, value) for a protobuf message; length-delimited values stay raw."""
    pos = 0
    while pos < len(buf):
        key, pos = _read_varint(buf, pos)
        number, wire = key >> 3, key & 7
        if wire == 0:
            value, pos = _read_varint(buf, pos)
        else:
            if wire == 2:
                length, pos = _read_varint(buf, pos)
            else:
                length = {1: 8, 5: 4}[wire]
            value, pos = buf[pos : pos + length], pos + length
        yield number, wire, value


def _tensor(name: str, dims: Sequence[int], values: Sequence[float]) -> bytes:
    return (
        b"".join(_varint_field(1, d) for d in dims)
        + _varint_field(2, FLOAT)
        + _floats_field(4, values)
        + _bytes_field(8, name.encode())
    )


def _value_info(name: str, dims: Sequence[int]) -> bytes:
    # TensorShapeProto.dim is a repeated *message*: each one is a Dimension{dim_value: d}.
    shape = b"".join(_bytes_field(1, _varint_field(1, d)) for d in dims)
    tensor_type = _varint_field(1, FLOAT) + _bytes_field(2, shape)
    return _bytes_field(1, name.encode()) + _bytes_field(2, _bytes_field(1, tensor_type))


def _node(op_type: str, inputs: Sequence[str], outputs: Sequence[str], name: str) -> bytes:
    return (
        b"".join(_bytes_field(1, i.encode()) for i in inputs)
        + b"".join(_bytes_field(2, o.encode()) for o in outputs)
        + _bytes_field(3, name.encode())
        + _bytes_field(4, op_type.encode())
    )


def linear_tanh_model(*, input_name: str, output_name: str, weights: Sequence[Sequence[float]]) -> bytes:
    """`output = tanh(input @ weights)`: a batch-1 linear policy with a saturating output.

    `weights` is [num_inputs][num_outputs]. Input is shaped [1, num_inputs].
    """
    rows, cols = len(weights), len(weights[0])
    flat = [weights[i][j] for j in range(cols) for i in range(rows)]  # row-major [rows, cols]
    # GraphProto.node is a repeated message: each node body goes in its own length-delimited field.
    graph = (
        _bytes_field(1, _node("MatMul", [input_name, "W"], ["mm"], "mm"))
        + _bytes_field(1, _node("Tanh", ["mm"], [output_name], "squash"))
        + _bytes_field(2, b"robooh_linear_policy")
        + _bytes_field(5, _tensor("W", [rows, cols], flat))
        + _bytes_field(11, _value_info(input_name, [1, rows]))
        + _bytes_field(12, _value_info(output_name, [1, cols]))
    )
    opset = _bytes_field(1, b"") + _varint_field(2, OPSET_VERSION)
    return (
        _varint_field(1, 8) + _bytes_field(2, b"robooh-lab") + _bytes_field(7, graph) + _bytes_field(8, opset)
    )


def decode_shape(model: bytes) -> tuple[list[int], list[int]]:
    """Read back (input dims, output dims) of a model written here, for tests and sanity checks."""
    graph = next(v for n, _, v in _fields(model) if n == 7)
    dims: list[list[int]] = []
    for number, _, value in _fields(graph):
        if number not in (11, 12):  # graph.input, graph.output
            continue
        tensor_type = next(
            v for n, _, v in _fields(next(v for n, _, v in _fields(value) if n == 2)) if n == 1
        )
        shape = next(v for n, _, v in _fields(tensor_type) if n == 2)
        dims.append(
            [next(v for dn, _, v in _fields(dim) if dn == 1) for dn, _, dim in _fields(shape) if dn == 1]
        )
    return (dims[0], dims[1]) if len(dims) == 2 else ([], [])
