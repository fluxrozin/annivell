import type { ZipReader } from './zip.ts';

/**
 * パスフレーズで暗号化した入れ物。中身は、暗号化しないときと同じ ZIP。
 * 1 MiB ごとに AES-256-GCM で暗号化し、全体をメモリーに載せずに読み書きする。鍵は PBKDF2-HMAC-SHA256 で作る。
 *
 * 見出し40バイト：目印8、版1、予備3、くり返しの回数4（リトルエンディアン）、塩16、ナンスの前半7、予備1。
 * ナンスは、前半7、何番目か4（ビッグエンディアン）、最後なら1の1バイト。見出し全体を認証に含める。
 * 順番の入れ替えや、途中で切れたファイルも、ナンスが合わずに見つかる。
 */
export type Cipher = Readonly<{
  randomBytes: (length: number) => Uint8Array;
  deriveKey: (passphrase: string, salt: Uint8Array, iterations: number) => Promise<Uint8Array>;
  /** 暗号文の後に、16バイトの認証タグを付けて返す */
  seal: (key: Uint8Array, nonce: Uint8Array, header: Uint8Array, data: Uint8Array) => Promise<Uint8Array>;
  /** 鍵が違うか、内容が変わっていれば例外を投げる */
  open: (key: Uint8Array, nonce: Uint8Array, header: Uint8Array, data: Uint8Array) => Promise<Uint8Array>;
}>;

export const MIN_PASSPHRASE = 8;
/** 改名する前のアプリの名前に由来する。変えると、前に作ったファイルを開けなくなる */
const MAGIC = new TextEncoder().encode('ANVLSEAL');
const VERSION = 1;
const HEADER = 40;
const TAG = 16;
const CHUNK = 1024 * 1024;
/** 総当たりに時間がかかるよう、鍵を作る計算をくり返す回数 */
const ITERATIONS = 600_000;
/** 細工したファイルで、終わらない計算をさせられないようにする */
const MAX_ITERATIONS = 5_000_000;

/** newer: 新しい形、passphrase: パスフレーズが違うか、先頭が壊れている、broken: 壊れている */
export class SealError extends Error {
  readonly problem: 'newer' | 'passphrase' | 'broken';
  constructor(problem: SealError['problem']) {
    super(`Sealed file problem: ${problem}`);
    this.problem = problem;
  }
}

/** 入力の方法で同じ文字の表し方が変わっても、同じ鍵になるようにする。 */
const normalized = (passphrase: string) => passphrase.normalize('NFKC');

function nonceAt(header: Uint8Array, index: number, last: boolean): Uint8Array {
  const nonce = new Uint8Array(12);
  nonce.set(header.subarray(32, 39));
  new DataView(nonce.buffer).setUint32(7, index);
  nonce[11] = last ? 1 : 0;
  return nonce;
}

export type Sealer = Readonly<{ write: (bytes: Uint8Array) => Promise<void>; finish: () => Promise<void> }>;

/** 渡された内容を暗号化しながら write へ流す。最後に finish を呼ぶ。 */
export async function createSealer(cipher: Cipher, passphrase: string, write: (bytes: Uint8Array) => Promise<void>): Promise<Sealer> {
  const header = new Uint8Array(HEADER);
  header.set(MAGIC);
  header[8] = VERSION;
  new DataView(header.buffer).setUint32(12, ITERATIONS, true);
  header.set(cipher.randomBytes(23), 16);
  const key = await cipher.deriveKey(normalized(passphrase), header.slice(16, 32), ITERATIONS);
  await write(header);
  const buffer = new Uint8Array(CHUNK);
  let [used, index] = [0, 0];
  const flush = async (last: boolean) => {
    await write(await cipher.seal(key, nonceAt(header, index, last), header, buffer.slice(0, used)));
    index += 1;
    used = 0;
  };
  return {
    write: async (bytes) => {
      for (let at = 0; at < bytes.length;) {
        // 続きがあるとわかってから流し、最後の分に印を付けられるようにする。
        if (used === CHUNK) await flush(false);
        const part = bytes.subarray(at, at + CHUNK - used);
        buffer.set(part, used);
        used += part.length;
        at += part.length;
      }
    },
    finish: () => flush(true),
  };
}

export async function isSealed(file: ZipReader): Promise<boolean> {
  if (file.size < MAGIC.length) return false;
  const start = await file.read(0, MAGIC.length);
  return MAGIC.every((byte, i) => start[i] === byte);
}

/** 暗号化したファイルを、中の ZIP として読めるようにする。パスフレーズは、ここで確かめる。 */
export async function openSealed(cipher: Cipher, file: ZipReader, passphrase: string): Promise<ZipReader> {
  if (file.size < HEADER + TAG) throw new SealError('broken');
  const header = (await file.read(0, HEADER)).slice();
  if (header[8] !== VERSION) throw new SealError('newer');
  const iterations = new DataView(header.buffer).getUint32(12, true);
  if (iterations < 1 || iterations > MAX_ITERATIONS) throw new SealError('broken');
  const body = file.size - HEADER;
  const count = Math.ceil(body / (CHUNK + TAG));
  const size = body - count * TAG;
  if (size < 0) throw new SealError('broken');
  const key = await cipher.deriveKey(normalized(passphrase), header.slice(16, 32), iterations);

  // 続けて読むことが多いので、直前の1つだけを覚えておく。
  let cached: Readonly<{ index: number; data: Uint8Array }> | undefined;
  const chunk = async (index: number): Promise<Uint8Array> => {
    if (cached?.index === index) return cached.data;
    const start = index * (CHUNK + TAG);
    const sealed = await file.read(HEADER + start, Math.min(CHUNK + TAG, body - start));
    const data = await cipher.open(key, nonceAt(header, index, index === count - 1), header, sealed)
      .catch(() => { throw new SealError(index === 0 ? 'passphrase' : 'broken'); });
    cached = { index, data };
    return data;
  };
  await chunk(0);
  return {
    size,
    read: async (offset, length) => {
      const result = new Uint8Array(length);
      for (let done = 0; done < length;) {
        const at = offset + done;
        const data = await chunk(Math.floor(at / CHUNK));
        const part = data.subarray(at % CHUNK, (at % CHUNK) + length - done);
        if (part.length === 0) throw new SealError('broken');
        result.set(part, done);
        done += part.length;
      }
      return result;
    },
  };
}
