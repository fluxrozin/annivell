import assert from 'node:assert/strict';
import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from 'node:crypto';
import { test } from 'node:test';

import { createSealer, isSealed, openSealed, SealError, type Cipher } from './sealed.ts';
import { readEntry, readZip, writeZip, type ZipReader } from './zip.ts';

const cipher: Cipher = {
  randomBytes: (length) => new Uint8Array(randomBytes(length)),
  deriveKey: async (passphrase, salt, iterations) => new Uint8Array(pbkdf2Sync(passphrase, salt, iterations, 32, 'sha256')),
  seal: async (key, nonce, header, data) => {
    const c = createCipheriv('aes-256-gcm', key, nonce).setAAD(header);
    return new Uint8Array(Buffer.concat([c.update(data), c.final(), c.getAuthTag()]));
  },
  open: async (key, nonce, header, data) => {
    const d = createDecipheriv('aes-256-gcm', key, nonce).setAAD(header).setAuthTag(data.slice(-16));
    return new Uint8Array(Buffer.concat([d.update(data.slice(0, -16)), d.final()]));
  },
};
const reader = (bytes: Uint8Array): ZipReader => ({ size: bytes.length, read: async (offset, length) => bytes.slice(offset, offset + length) });
const MIB = 1024 * 1024;

async function seal(parts: readonly Uint8Array[], passphrase = 'correct horse'): Promise<Uint8Array> {
  const out: Uint8Array[] = [];
  const sealer = await createSealer(cipher, passphrase, async (bytes) => void out.push(bytes.slice()));
  for (const part of parts) await sealer.write(part);
  await sealer.finish();
  return new Uint8Array(Buffer.concat(out));
}
const problemOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof SealError) return error.problem;
    throw error;
  }
  return undefined;
};

test('暗号化した ZIP を、1 MiB の境目をまたいでも、そのまま読み戻せる', async () => {
  const photo = new Uint8Array(randomBytes(2 * MIB + 123));
  const out: Uint8Array[] = [];
  const sealer = await createSealer(cipher, 'ﾊﾟｽﾌﾚｰｽﾞ', async (bytes) => void out.push(bytes.slice()));
  await writeZip([{ name: 'a.json', read: async () => new TextEncoder().encode('秘密のメモ') }, { name: 'p.jpg', read: async () => photo }], new Date(2027, 0, 1), sealer.write);
  await sealer.finish();
  const bytes = new Uint8Array(Buffer.concat(out));
  assert.ok(await isSealed(reader(bytes)));
  assert.equal(Buffer.from(bytes).includes('秘密のメモ'), false);
  // 半角で入力しても、全角と同じパスフレーズとして開ける
  const opened = await openSealed(cipher, reader(bytes), 'パスフレーズ');
  const entries = await readZip(opened);
  assert.equal(new TextDecoder().decode(await readEntry(opened, entries.get('a.json')!)), '秘密のメモ');
  assert.deepEqual(await readEntry(opened, entries.get('p.jpg')!), photo);
});

test('ちょうど 1 MiB や空でも、大きさが変わらない', async () => {
  for (const size of [0, 1, MIB, MIB + 1]) {
    const opened = await openSealed(cipher, reader(await seal([new Uint8Array(size).fill(7)])), 'correct horse');
    assert.equal(opened.size, size);
    if (size > 0) assert.deepEqual(await opened.read(size - 1, 1), Uint8Array.of(7));
  }
});

test('違うパスフレーズ、変わった中身、入れ替え、途中で切れたファイルを断る', async () => {
  const bytes = await seal([new Uint8Array(3 * MIB).fill(1)]);
  const readAll = async (file: Uint8Array) => {
    const opened = await openSealed(cipher, reader(file), 'correct horse');
    await opened.read(0, opened.size);
  };
  assert.equal(await problemOf(readAll(bytes)), undefined);
  assert.equal(await problemOf(openSealed(cipher, reader(bytes), 'wrong horse')), 'passphrase');
  const changed = bytes.slice();
  changed[40 + MIB + 16 + 5]! ^= 1;
  assert.equal(await problemOf(readAll(changed)), 'broken');
  const block = MIB + 16;
  const [head, a, b, c] = [bytes.slice(0, 40), bytes.slice(40, 40 + block), bytes.slice(40 + block, 40 + 2 * block), bytes.slice(40 + 2 * block)];
  assert.equal(await problemOf(readAll(new Uint8Array(Buffer.concat([head, a, c, b])))), 'broken');
  // 区切りのちょうどで切れても見つかる
  assert.equal(await problemOf(readAll(new Uint8Array(Buffer.concat([head, a, b])))), 'broken');
  const newer = bytes.slice();
  newer[8] = 2;
  assert.equal(await problemOf(readAll(newer)), 'newer');
  const endless = bytes.slice();
  endless.fill(255, 12, 16);
  assert.equal(await problemOf(readAll(endless)), 'broken');
});

test('同じ内容でも、暗号化するたびに違うファイルになる', async () => {
  const data = [new Uint8Array(10)];
  assert.notDeepEqual(await seal(data), await seal(data));
  assert.equal(await isSealed(reader(new TextEncoder().encode('PK'))), false);
});
