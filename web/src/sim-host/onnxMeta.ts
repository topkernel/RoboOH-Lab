/**
 * What an ONNX file says of itself — the tensors it takes and gives, with their shapes — read
 * from the file, without a runtime.
 *
 * An ONNX file is a protobuf `ModelProto`. Its graph's inputs and outputs are `ValueInfoProto`s:
 * a name, an element type and a `TensorShapeProto`, whose dimensions are each a number or the
 * name of an axis left open. Only that path is read, with a reader for protobuf's wire format
 * (https://protobuf.dev/programming-guides/encoding/). The Sim Host has no ONNX Runtime of its
 * own — the engine's is inside its bundle — and what it needs is to say of a person's own model,
 * before the model is trusted with a scene, whether its shapes are the scene's policy's.
 */

/** One dimension as the model declares it: its length, the name of an axis left open, or nothing. */
export type Dim = number | string | null

export interface TensorInfo {
  name: string
  /** ONNX's `TensorProto.DataType`: 1 is float32, 7 int64, 9 bool, … */
  elementType: number
  dims: Dim[]
}

export interface OnnxSignature {
  inputs: TensorInfo[]
  outputs: TensorInfo[]
}

/** What a scene's policy slot takes and gives: one observation vector in, one action vector out. */
export interface PolicySlot {
  obs: number
  act: number
}

/** Whether a model fits a slot: what is wrong with it, if anything, and what could not be checked. */
export interface Fit {
  problem: string | null
  /** Some dimension is left open, so its length is only known once the model runs. */
  open: boolean
}

const ELEMENT_TYPES: Record<number, string> = {
  1: 'float32',
  2: 'uint8',
  3: 'int8',
  4: 'uint16',
  5: 'int16',
  6: 'int32',
  7: 'int64',
  8: 'string',
  9: 'bool',
  10: 'float16',
  11: 'float64',
}
const FLOAT32 = 1

const TEXT = new TextDecoder()

/** protobuf's wire format: each field is a key — its number and a wire type — then its value. */
class Wire {
  private at = 0

  constructor(private readonly bytes: Uint8Array) {}

  get done(): boolean {
    return this.at >= this.bytes.length
  }

  private byte(): number {
    const byte = this.bytes[this.at]
    if (byte === undefined) throw new Error('文件在一个字段中间就结束了')
    this.at += 1
    return byte
  }

  /** A varint: seven bits to a byte, the low end first. */
  varint(): number {
    let value = 0
    for (let shift = 0; ; shift += 7) {
      const byte = this.byte()
      value += (byte & 0x7f) * 2 ** shift
      if (!(byte & 0x80)) return value
    }
  }

  /** A length-delimited value: a string, bytes, or a nested message. */
  chunk(): Uint8Array {
    const length = this.varint()
    const end = this.at + length
    if (end > this.bytes.length) throw new Error('文件在一个字段中间就结束了')
    const slice = this.bytes.subarray(this.at, end)
    this.at = end
    return slice
  }

  /** Skips a value the reader has no use for. */
  skip(wire: number): void {
    if (wire === 0) this.varint()
    else if (wire === 1) this.fixed(8)
    else if (wire === 2) this.chunk()
    else if (wire === 5) this.fixed(4)
    else throw new Error('读不懂这个文件：不是 ONNX 模型')
  }

  private fixed(length: number): void {
    if (this.at + length > this.bytes.length) throw new Error('文件在一个字段中间就结束了')
    this.at += length
  }

  /** The message's fields in turn; `take` reads each one, or skips it. */
  fields(take: (number: number, wire: number, reader: Wire) => void): void {
    while (!this.done) {
      const key = this.varint()
      take(Math.floor(key / 8), key % 8, this)
    }
  }
}

/** The nested messages under one repeated field of the message `bytes`. */
function messages(bytes: Uint8Array, field: number): Uint8Array[] {
  const found: Uint8Array[] = []
  new Wire(bytes).fields((number, wire, reader) => {
    if (number === field && wire === 2) found.push(reader.chunk())
    else reader.skip(wire)
  })
  return found
}

/** The string that a message's field holds, if it holds one. */
function text(bytes: Uint8Array, field: number): string {
  let found = ''
  new Wire(bytes).fields((number, wire, reader) => {
    if (number === field && wire === 2) found = TEXT.decode(reader.chunk())
    else reader.skip(wire)
  })
  return found
}

/** A `Dimension`: a length, the name of an axis left open, or neither. */
function dimension(bytes: Uint8Array): Dim {
  let value: Dim = null
  new Wire(bytes).fields((number, wire, reader) => {
    if (number === 1 && wire === 0) value = reader.varint()
    else if (number === 2 && wire === 2) value = TEXT.decode(reader.chunk())
    else reader.skip(wire)
  })
  return value
}

/** The `TensorTypeProto` under a `TypeProto`'s first field: its element type and its dimensions. */
function tensorType(bytes: Uint8Array): Pick<TensorInfo, 'elementType' | 'dims'> {
  const info = { elementType: 0, dims: [] as Dim[] }
  const tensor = messages(bytes, 1)[0]
  new Wire(tensor ?? new Uint8Array(0)).fields((number, wire, reader) => {
    if (number === 1 && wire === 0) info.elementType = reader.varint()
    else if (number === 2 && wire === 2) info.dims = messages(reader.chunk(), 1).map(dimension)
    else reader.skip(wire)
  })
  return info
}

/** A `ValueInfoProto`: a tensor's name, element type and shape. */
function tensorInfo(bytes: Uint8Array): TensorInfo {
  const info: TensorInfo = { name: '', elementType: 0, dims: [] }
  new Wire(bytes).fields((number, wire, reader) => {
    if (number === 1 && wire === 2) info.name = TEXT.decode(reader.chunk())
    else if (number === 2 && wire === 2) Object.assign(info, tensorType(reader.chunk()))
    else reader.skip(wire)
  })
  return info
}

/**
 * The inputs and outputs the model declares, in the order the engine addresses them (by
 * position, whatever their names).
 */
export function onnxSignature(bytes: ArrayBuffer): OnnxSignature {
  const graph = messages(new Uint8Array(bytes), 7)[0]
  if (!graph) throw new Error('这个文件里没有计算图，不是 ONNX 模型')
  // A graph's initializers are its weights, listed among its inputs by the old IR.
  const weights = new Set(messages(graph, 5).map((node) => text(node, 1)))
  const declared = (field: number) =>
    messages(graph, field)
      .filter((node) => !weights.has(text(node, 1)))
      .map(tensorInfo)
  return { inputs: declared(11), outputs: declared(12) }
}

export const elementType = (type: number): string => ELEMENT_TYPES[type] ?? `类型 ${type}`

/** `[1, 411]`; an axis left open shows its name, or `?`. */
export const shapeOf = (dims: Dim[]): string =>
  `[${dims.map((dim) => (typeof dim === 'number' ? dim : dim || '?')).join(', ')}]`

/** `obs: float32 [1, 411]` */
export const describe = (tensor: TensorInfo): string =>
  `${tensor.name || '（未命名）'}: ${elementType(tensor.elementType)} ${shapeOf(tensor.dims)}`

/**
 * Whether the engine can feed a vector of `n` values to a tensor of these dims. With two or
 * fewer dims it feeds a row, `[1, n]`; with more, the declared shape itself when that holds
 * exactly n values (mjswan's `OnnxModule.inputDims`) — how a network takes an image.
 */
function takes(dims: Dim[], n: number): { ok: boolean; open: boolean } {
  const open = dims.some((dim) => typeof dim !== 'number')
  const sizes = dims.map((dim) => (typeof dim === 'number' ? dim : 1))
  if (dims.length > 2) return { ok: sizes.reduce((a, b) => a * b, 1) === n, open }
  if (dims.length < 2 || sizes[0] !== 1) return { ok: false, open }
  return { ok: dims[1] === n || typeof dims[1] !== 'number', open }
}

/** Whether a tensor of these dims holds `n` values flattened, which is how the engine reads an action. */
function gives(dims: Dim[], n: number): { ok: boolean; open: boolean } {
  const open = dims.some((dim) => typeof dim !== 'number')
  const size = dims.reduce((total: number, dim) => total * (typeof dim === 'number' ? dim : 1), 1)
  return { ok: open || size === n, open }
}

/**
 * Why a model cannot stand in for the policy of a slot, told from what its file declares —
 * or `null` when it can. The model must take one vector, of float32, sized to the scene's
 * observation, and give one of the scene's action size: anything else the engine either
 * rejects when it runs, or — given a second input it has nothing for — runs without.
 */
export function unfit(signature: OnnxSignature, slot: PolicySlot): Fit {
  const [input, ...otherInputs] = signature.inputs
  const [output] = signature.outputs
  let open = false
  const problem: string | null = (() => {
    if (!input) return '它没有声明输入'
    if (otherInputs.length)
      return `它要 ${signature.inputs.length} 个输入（${signature.inputs.map((t) => t.name).join('、')}），而策略位只有一个观测向量可给`
    if (input.elementType !== FLOAT32) return `它的输入是 ${elementType(input.elementType)}，策略位给的是 float32`
    const fed = takes(input.dims, slot.obs)
    open = fed.open
    if (!fed.ok) return `它的输入是 ${shapeOf(input.dims)}，放不下 ${slot.obs} 维的观测`
    if (!output) return '它没有声明输出'
    if (output.elementType !== FLOAT32) return `它的输出是 ${elementType(output.elementType)}，场景要的是 float32 的动作`
    const made = gives(output.dims, slot.act)
    open ||= made.open
    if (!made.ok) return `它的输出是 ${shapeOf(output.dims)}，不是 ${slot.act} 个动作`
    return null
  })()
  return { problem, open }
}
