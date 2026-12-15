/**
 * The `.mjz` scene archive, which is a zip — read and rewritten here, in the browser, so that
 * the model a scene runs on can be looked at in the page itself, and changed there.
 *
 * No dependency, and only as much of the format as these archives use: no zip64, and entries
 * either stored or deflated. The reader passes over meshes and textures; the rewriter carries
 * them over untouched.
 */

/** The endings worth showing. */
const TEXT = /\.(xml|json|txt|obj|mtl|yaml|yml)$/i

const END_OF_DIRECTORY = 0x06054b50
const ENTRY = 0x02014b50
const HEADER = 0x04034b50
/** A flag of both headers: the name is UTF-8. */
const UTF8 = 0x0800

/** One entry of the archive, as its record in the central directory tells it. */
interface Entry {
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
function directory(bytes: ArrayBuffer): Entry[] {
  const view = new DataView(bytes)
  const last = bytes.byteLength - 22
  let end = -1
  for (let at = last; at >= Math.max(0, last - 0xffff); at--) {
    if (view.getUint32(at, true) === END_OF_DIRECTORY) {
      end = at
      break
    }
  }
  if (end < 0) throw new Error('不是 mjz（zip）文件：找不到文件目录')
  const count = view.getUint16(end + 10, true)
  let at = view.getUint32(end + 16, true)
  const decoder = new TextDecoder()
  const entries: Entry[] = []
  for (let index = 0; index < count; index++) {
    if (view.getUint32(at, true) !== ENTRY) throw new Error('mjz 的文件目录读不懂')
    const nameLength = view.getUint16(at + 28, true)
    const extraLength = view.getUint16(at + 30, true)
    const commentLength = view.getUint16(at + 32, true)
    const header = view.getUint32(at + 42, true)
    const entry: Entry = {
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

/** The text files in the archive, by name. */
export async function readMjz(bytes: ArrayBuffer): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  for (const entry of directory(bytes)) {
    if (!TEXT.test(entry.name)) continue
    const data = bytes.slice(entry.data, entry.data + entry.packed)
    files[entry.name] = new TextDecoder().decode(entry.method === 0 ? data : await inflate(data))
  }
  return files
}

/** How many entries are neither text nor directories: the meshes and textures, carried over unnamed. */
export function binaryCount(bytes: ArrayBuffer): number {
  return directory(bytes).filter((entry) => !TEXT.test(entry.name) && !entry.name.endsWith('/')).length
}

async function inflate(data: ArrayBuffer): Promise<ArrayBuffer> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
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

/**
 * The same archive with some of its text files replaced: what a scene runs on once its model
 * was changed in the page. Every other entry is carried over exactly as it was, compressed
 * data and all, so a mesh is neither unpacked nor packed again; the entries given here are
 * stored uncompressed. An archive beyond zip's original limits is refused: none of these
 * scenes is near them.
 *
 * Only files the archive already has: the engine takes the last XML at the archive's root for
 * the model, so one added there would be read in its place.
 */
export function rewriteMjz(bytes: ArrayBuffer, replaced: Record<string, string>): ArrayBuffer {
  const entries = directory(bytes)
  const changed = new Map(Object.entries(replaced))
  for (const name of changed.keys()) {
    if (!entries.some((entry) => entry.name === name)) throw new Error(`归档里没有「${name}」，这里只改已有的文件`)
  }
  // A limit zip's counters have: past it a rebuild would have to write zip64, which this does not.
  const tooLarge = (): never => {
    throw new Error('改过的场景包太大了，这里重新打包不了')
  }
  const encoder = new TextEncoder()
  const parts: Uint8Array[] = []
  const records: Uint8Array[] = []
  let size = 0
  let centralSize = 0
  const write = (entry: Entry, method: number, crc: number, unpacked: number, data: Uint8Array) => {
    const name = encoder.encode(entry.name)
    if (size + 30 + name.length + data.length >= 0xffffffff) tooLarge()
    const local = new DataView(new ArrayBuffer(30))
    local.setUint32(0, HEADER, true)
    local.setUint16(4, 20, true)
    // Of the flags only the name's is kept: the sizes are written here, so none follows the data.
    local.setUint16(6, entry.flags & UTF8, true)
    local.setUint16(8, method, true)
    local.setUint16(10, entry.time, true)
    local.setUint16(12, entry.date, true)
    local.setUint32(14, crc, true)
    local.setUint32(18, data.length, true)
    local.setUint32(22, unpacked, true)
    local.setUint16(26, name.length, true)
    const record = new DataView(new ArrayBuffer(46))
    record.setUint32(0, ENTRY, true)
    record.setUint16(4, 20, true)
    record.setUint16(6, 20, true)
    record.setUint16(8, entry.flags & UTF8, true)
    record.setUint16(10, method, true)
    record.setUint16(12, entry.time, true)
    record.setUint16(14, entry.date, true)
    record.setUint32(16, crc, true)
    record.setUint32(20, data.length, true)
    record.setUint32(24, unpacked, true)
    record.setUint16(28, name.length, true)
    record.setUint32(38, entry.attrs, true)
    record.setUint32(42, size, true)
    parts.push(new Uint8Array(local.buffer), name, data)
    records.push(new Uint8Array(record.buffer), name)
    size += 30 + name.length + data.length
    centralSize += 46 + name.length
  }
  const stored = (entry: Entry, text: string) => {
    const data = encoder.encode(text)
    write(entry, 0, crc32(data), data.length, data)
  }
  let count = 0
  for (const entry of entries) {
    const text = changed.get(entry.name)
    if (text === undefined) write(entry, entry.method, entry.crc, entry.size, new Uint8Array(bytes, entry.data, entry.packed))
    else stored({ ...entry, flags: entry.flags | UTF8 }, text)
    count += 1
  }
  if (count > 0xffff || size + centralSize >= 0xffffffff) tooLarge()
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, END_OF_DIRECTORY, true)
  end.setUint16(8, count, true)
  end.setUint16(10, count, true)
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
