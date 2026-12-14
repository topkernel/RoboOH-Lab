/**
 * The text files inside an `.mjz` scene archive, which is a zip — read here, in the browser, so
 * that the model a scene runs on can be looked at in the page itself.
 *
 * No dependency, and only as much of the format as these archives use: no zip64, and entries
 * either stored or deflated. Meshes and textures are passed over; what is kept is what a person
 * can read.
 */

/** The endings worth showing. */
const TEXT = /\.(xml|json|txt|obj|mtl|yaml|yml)$/i

const END_OF_DIRECTORY = 0x06054b50
const ENTRY = 0x02014b50

export async function readMjz(bytes: ArrayBuffer): Promise<Record<string, string>> {
  const view = new DataView(bytes)
  // The directory is found from the end of the file: its record ends with a comment of at most
  // 64 KiB, and is itself 22 bytes.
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
  const files: Record<string, string> = {}
  for (let index = 0; index < count; index++) {
    if (view.getUint32(at, true) !== ENTRY) throw new Error('mjz 的文件目录读不懂')
    const method = view.getUint16(at + 10, true)
    const packed = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const extraLength = view.getUint16(at + 30, true)
    const commentLength = view.getUint16(at + 32, true)
    const header = view.getUint32(at + 42, true)
    const name = decoder.decode(new Uint8Array(bytes, at + 46, nameLength))
    at += 46 + nameLength + extraLength + commentLength
    if (!TEXT.test(name)) continue
    // The entry's own header, before its data, repeats the name: its lengths are its own.
    const start = header + 30 + view.getUint16(header + 26, true) + view.getUint16(header + 28, true)
    const data = bytes.slice(start, start + packed)
    files[name] = decoder.decode(method === 0 ? data : await inflate(data))
  }
  return files
}

async function inflate(data: ArrayBuffer): Promise<ArrayBuffer> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Response(stream).arrayBuffer()
}
