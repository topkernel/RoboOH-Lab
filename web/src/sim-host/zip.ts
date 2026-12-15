/**
 * As much of zip as these pages need, with no dependency: entries stored or deflated, no zip64.
 * A scene archive (`.mjz`) is a zip, and so is a scene bundle saved from the page.
 *
 * The reader goes by the central directory, as any zip tool writes it; the writer packs each
 * file once, with the sizes in its header, so that nothing follows the data.
 */

const END_OF_DIRECTORY = 0x06054b50
const ENTRY = 0x02014b50
const HEADER = 0x04034b50
/** A flag of both headers: the name is UTF-8. */
const UTF8 = 0x0800

/** One entry of an archive, as its record in the central directory tells it. */
export interface ZipEntry {
  name: string
  /** 0 stored, 8 deflated. */
  method: number
  crc: number
  /** Its length as packed, and as unpacked. */
  packed: number
  size: number
  flags: number
  time: number
  date: number
  attrs: number
  /** Where its data begins: after its own local header. */
  data: number
}

/** The archive's central directory. Its record ends the file, with a comment of at most 64 KiB after it, and is itself 22 bytes. */
export function directory(bytes: ArrayBuffer): ZipEntry[] {
  const view = new DataView(bytes)
  const last = bytes.byteLength - 22
  let end = -1
  for (let at = last; at >= Math.max(0, last - 0xffff); at--) {
    if (view.getUint32(at, true) === END_OF_DIRECTORY) {
      end = at
      break
    }
  }
  if (end < 0) throw new Error('不是 zip 文件：找不到文件目录')
  const count = view.getUint16(end + 10, true)
  let at = view.getUint32(end + 16, true)
  const decoder = new TextDecoder()
  const entries: ZipEntry[] = []
  for (let index = 0; index < count; index++) {
    if (view.getUint32(at, true) !== ENTRY) throw new Error('zip 的文件目录读不懂')
    const nameLength = view.getUint16(at + 28, true)
    const extraLength = view.getUint16(at + 30, true)
    const commentLength = view.getUint16(at + 32, true)
    const header = view.getUint32(at + 42, true)
    const entry: ZipEntry = {
      name: decoder.decode(new Uint8Array(bytes, at + 46, nameLength)),
      method: view.getUint16(at + 10, true),
      crc: view.getUint32(at + 16, true),
      packed: view.getUint32(at + 20, true),
      size: view.getUint32(at + 24, true),
      flags: view.getUint16(at + 8, true),
      time: view.getUint16(at + 12, true),
      date: view.getUint16(at + 14, true),
      attrs: view.getUint32(at + 38, true),
      // The entry's own header, before its data, repeats the name: its lengths are its own.
      data: header + 30 + view.getUint16(header + 26, true) + view.getUint16(header + 28, true),
    }
    entries.push(entry)
    at += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

export async function inflate(data: ArrayBuffer): Promise<ArrayBuffer> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Response(stream).arrayBuffer()
}

async function deflate(data: Uint8Array): Promise<ArrayBuffer> {
  const stream = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return new Response(stream).arrayBuffer()
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let value = n
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  return value >>> 0
})

/** The CRC-32 that every entry of a zip carries. */
export function crc32(data: Uint8Array): number {
  let value = 0xffffffff
  for (let at = 0; at < data.length; at++) value = (CRC_TABLE[(value ^ (data[at] ?? 0)) & 0xff] ?? 0) ^ (value >>> 8)
  return (value ^ 0xffffffff) >>> 0
}

/** A file to write into an archive. */
export interface ZipFile {
  name: string
  data: Uint8Array
  /**
   * The data as it stands is already packed — carried over from another archive — this way,
   * with this check and this length once unpacked.
   */
  packed?: { method: number; crc: number; size: number }
  /** Unpacked data that is not to be packed: an archive itself, or a model's weights. */
  stored?: boolean
  time?: number
  date?: number
  attrs?: number
}

/**
 * An archive of these files, in this order. What is not already packed is deflated where that
 * makes it smaller, and written as it is where it does not. An archive beyond zip's original
 * limits is refused: none of these bundles is near them.
 */
export async function writeZip(files: readonly ZipFile[]): Promise<ArrayBuffer> {
  const tooLarge = (): never => {
    throw new Error('打出来的压缩包太大了，这里打包不了（超过 4 GB 或 65535 个文件）')
  }
  const encoder = new TextEncoder()
  const parts: Uint8Array[] = []
  const records: Uint8Array[] = []
  let size = 0
  let centralSize = 0
  for (const file of files) {
    let data = file.data
    let method = file.packed?.method ?? (file.stored ? 0 : 8)
    const crc = file.packed?.crc ?? crc32(file.data)
    const unpacked = file.packed?.size ?? data.byteLength
    if (!file.packed && !file.stored) {
      const smaller = new Uint8Array(await deflate(file.data))
      if (smaller.byteLength < data.byteLength) data = smaller
      else method = 0
    }
    const name = encoder.encode(file.name)
    if (size + 30 + name.length + data.byteLength >= 0xffffffff) tooLarge()
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, HEADER, true)
    local.setUint16(4, 20, true)
    // Of the flags only the name's is kept: the sizes are written here, so none follows the data.
    local.setUint16(6, UTF8, true)
    local.setUint16(8, method, true)
    local.setUint16(10, file.time ?? 0, true)
    local.setUint16(12, file.date ?? 0, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, data.byteLength, true)
    local.setUint32(22, unpacked, true)
    local.setUint16(26, name.length, true)
    const record = new DataView(new ArrayBuffer(46))
    record.setUint32(0, ENTRY, true)
    record.setUint16(4, 20, true)
    record.setUint16(6, 20, true)
    record.setUint16(8, UTF8, true)
    record.setUint16(10, method, true)
    record.setUint16(12, file.time ?? 0, true)
    record.setUint16(14, file.date ?? 0, true)
    record.setUint32(16, crc, true)
    record.setUint32(20, data.byteLength, true)
    record.setUint32(24, unpacked, true)
    record.setUint16(28, name.length, true)
    record.setUint32(38, file.attrs ?? 0, true)
    record.setUint32(42, size, true)
    parts.push(new Uint8Array(local.buffer), name, data)
    records.push(new Uint8Array(record.buffer), name)
    size += 30 + name.length + data.byteLength
    centralSize += 46 + name.length
  }
  if (files.length > 0xffff || size + centralSize >= 0xffffffff) tooLarge()
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, END_OF_DIRECTORY, true)
  end.setUint16(8, files.length, true)
  end.setUint16(10, files.length, true)
  end.setUint32(12, centralSize, true)
  end.setUint32(16, size, true)
  const all = new Uint8Array(size + centralSize + 22)
  let at = 0
  for (const part of [...parts, ...records, new Uint8Array(end.buffer)]) {
    all.set(part, at)
    at += part.length
  }
  return all.buffer
}
