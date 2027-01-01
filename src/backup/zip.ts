/**
 * 圧縮しない ZIP の読み書き。写真はすでに圧縮されているので、まとめるだけにする。
 * 1つずつ読み書きし、写真が多くても、全体をメモリーに載せない。
 */

export type ZipSource = Readonly<{ name: string; read: () => Promise<Uint8Array> }>;
export type ZipReader = Readonly<{ size: number; read: (offset: number, length: number) => Promise<Uint8Array> }>;
export type ZipEntry = Readonly<{ size: number; crc: number; offset: number }>;

const LOCAL = 0x04034b50;
const CENTRAL = 0x02014b50;
const END = 0x06054b50;
const LOCAL_SIZE = 30;
const CENTRAL_SIZE = 46;
const END_SIZE = 22;
const MAX_ENTRIES = 0xffff;
const MAX_SIZE = 0xffffffff;
const UTF8_NAMES = 0x0800;
const ENCRYPTED = 0x0001;

const TABLES = Array.from({ length: 4 }, () => new Uint32Array(256)) as [Uint32Array, Uint32Array, Uint32Array, Uint32Array];
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  TABLES[0][i] = c;
}
for (let t = 1; t < 4; t++) {
  for (let i = 0; i < 256; i++) TABLES[t]![i] = TABLES[0][TABLES[t - 1]![i]! & 255]! ^ (TABLES[t - 1]![i]! >>> 8);
}

/** ZIP で使う検査値。写真が多いと時間がかかるので、4バイトずつ計算する。 */
export function crc32(bytes: Uint8Array): number {
  const [t0, t1, t2, t3] = TABLES;
  const aligned = bytes.byteOffset % 4 === 0 ? bytes : bytes.slice();
  const words = new Uint32Array(aligned.buffer, aligned.byteOffset, aligned.length >> 2);
  let c = -1;
  for (let i = 0; i < words.length; i++) {
    c ^= words[i]!;
    c = t3[c & 255]! ^ t2[(c >>> 8) & 255]! ^ t1[(c >>> 16) & 255]! ^ t0[c >>> 24]!;
  }
  for (let i = words.length * 4; i < aligned.length; i++) c = t0[(c ^ aligned[i]!) & 255]! ^ (c >>> 8);
  return ~c >>> 0;
}

export async function writeZip(
  sources: readonly ZipSource[], modified: Date, write: (bytes: Uint8Array) => Promise<void>, onWritten: (count: number) => void = () => {},
): Promise<void> {
  if (sources.length > MAX_ENTRIES) throw new Error('Too many files for a ZIP');
  const directory: Uint8Array[] = [];
  let offset = 0;
  const put = async (bytes: Uint8Array) => {
    offset += bytes.length;
    if (offset > MAX_SIZE) throw new Error('Too large for a ZIP');
    await write(bytes);
  };
  for (const [i, { name, read }] of sources.entries()) {
    const data = await read();
    const nameBytes = new TextEncoder().encode(name);
    const start = offset;
    // 版から大きさまでは、ファイルごとの見出しと目次で同じ並びになる
    const common = (view: DataView, at: number) => {
      view.setUint16(at, 20, true);
      view.setUint16(at + 2, UTF8_NAMES, true);
      view.setUint16(at + 4, 0, true);
      view.setUint16(at + 6, dosTime(modified), true);
      view.setUint16(at + 8, dosDate(modified), true);
      view.setUint32(at + 10, crc, true);
      view.setUint32(at + 14, data.length, true);
      view.setUint32(at + 18, data.length, true);
      view.setUint16(at + 22, nameBytes.length, true);
    };
    const crc = crc32(data);
    await put(record(LOCAL, LOCAL_SIZE, nameBytes, (view) => common(view, 4)));
    await put(data);
    directory.push(record(CENTRAL, CENTRAL_SIZE, nameBytes, (view) => {
      view.setUint16(4, 20, true);
      common(view, 6);
      view.setUint32(42, start, true);
    }));
    onWritten(i + 1);
  }
  const start = offset;
  for (const bytes of directory) await put(bytes);
  const size = offset - start;
  await put(record(END, END_SIZE, new Uint8Array(), (view) => {
    view.setUint16(8, directory.length, true);
    view.setUint16(10, directory.length, true);
    view.setUint32(12, size, true);
    view.setUint32(16, start, true);
  }));
}

/** ZIP の先頭か。途中で切れた ZIP も含む。 */
export async function startsAsZip(file: ZipReader): Promise<boolean> {
  return file.size >= 4 && viewOf(await readExactly(file, 0, 4)).getUint32(0, true) === LOCAL;
}

/** 目次を読む。壊れている、または圧縮や暗号化をしてあれば例外を投げる。 */
export async function readZip(file: ZipReader): Promise<ReadonlyMap<string, ZipEntry>> {
  // 末尾に付けられる注釈は、最大で65,535バイト
  const tailSize = Math.min(file.size, END_SIZE + 0xffff);
  const tail = viewOf(await readExactly(file, file.size - tailSize, tailSize));
  let end = tailSize - END_SIZE;
  while (end >= 0 && tail.getUint32(end, true) !== END) end--;
  if (end < 0) throw new Error('Not a ZIP');
  const count = tail.getUint16(end + 10, true);
  const bytes = await readExactly(file, tail.getUint32(end + 16, true), tail.getUint32(end + 12, true));
  const view = viewOf(bytes);
  const entries = new Map<string, ZipEntry>();
  let at = 0;
  for (let i = 0; i < count; i++) {
    if (view.getUint32(at, true) !== CENTRAL) throw new Error('Broken ZIP directory');
    const nameEnd = at + CENTRAL_SIZE + view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.slice(at + CENTRAL_SIZE, nameEnd));
    const size = view.getUint32(at + 24, true);
    const stored = view.getUint16(at + 10, true) === 0 && view.getUint32(at + 20, true) === size;
    if (!stored || view.getUint16(at + 8, true) & ENCRYPTED || entries.has(name)) throw new Error('Unsupported ZIP');
    entries.set(name, { size, crc: view.getUint32(at + 16, true), offset: view.getUint32(at + 42, true) });
    at = nameEnd + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return entries;
}

/** 中身を読み、書き出したときと同じであることを確かめる。 */
export async function readEntry(file: ZipReader, { size, crc, offset }: ZipEntry): Promise<Uint8Array> {
  const header = viewOf(await readExactly(file, offset, LOCAL_SIZE));
  if (header.getUint32(0, true) !== LOCAL) throw new Error('Broken ZIP entry');
  const data = await readExactly(file, offset + LOCAL_SIZE + header.getUint16(26, true) + header.getUint16(28, true), size);
  if (crc32(data) !== crc) throw new Error('ZIP checksum mismatch');
  return data;
}

async function readExactly(file: ZipReader, offset: number, length: number): Promise<Uint8Array> {
  // 壊れた値のまま読むと、大量のメモリーを確保してしまう。
  if (offset < 0 || offset + length > file.size) throw new Error('ZIP is cut off');
  const bytes = length === 0 ? new Uint8Array() : await file.read(offset, length);
  if (bytes.length !== length) throw new Error('ZIP is cut off');
  return bytes;
}

function record(signature: number, size: number, name: Uint8Array, fill: (view: DataView) => void): Uint8Array {
  const bytes = new Uint8Array(size + name.length);
  const view = viewOf(bytes);
  view.setUint32(0, signature, true);
  fill(view);
  bytes.set(name, size);
  return bytes;
}

const viewOf = (bytes: Uint8Array): DataView => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const dosTime = (d: Date): number => (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
const dosDate = (d: Date): number => ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
