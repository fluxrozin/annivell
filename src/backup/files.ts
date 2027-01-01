import { Directory, File, FileMode, Paths } from 'expo-file-system';

import { photoFiles } from '../anniversaries/photos.ts';
import { deviceCipher } from './cipher.ts';
import { BackupError, DATA_FILE, formatBackup, OLD_DATA_FILE, parseBackup, type Backup } from './format.ts';
import { createSealer, isSealed, openSealed, SealError } from './sealed.ts';
import { readEntry, readZip, startsAsZip, writeZip, type ZipReader, type ZipSource } from './zip.ts';

const PHOTOS = 'photos/';

export type Progress = (done: number, total: number) => void;

/** 検査を終え、写真を一時フォルダーに取り出したバックアップ */
export type OpenedBackup = Readonly<{ backup: Backup; photos: Directory; photoCount: number }>;

const exportFolder = () => new Directory(Paths.cache, 'backup-export');
const openedPhotos = () => new Directory(Paths.cache, 'backup-photos');

/**
 * バックアップを一時フォルダーに作り、書き終えてから全体を読み直して、壊れていないことを確かめる。
 * passphrase があれば暗号化する。共有を途中でやめると終わりがわからないので、前の分は次に作るときに消す。
 */
export async function createBackup(content: Omit<Backup, 'createdAt'>, passphrase: string | undefined, onProgress: Progress): Promise<File> {
  const createdAt = new Date();
  const sources: ZipSource[] = [];
  const written = new Set<string>();
  // ファイルが失われた写真は、写真なしとして書き出す。
  const collect = <T extends { photo: string; photoFraming: unknown }>(item: T): T => {
    const files = photoFiles(item.photo);
    // 同じ写真を使うものが複数あっても、写真は1度だけ入れる。名前が重なる ZIP は読み込めない。
    if (!written.has(item.photo)) sources.push(...files.map((file) => ({ name: PHOTOS + file.name, read: () => file.bytes() })));
    written.add(item.photo);
    return files.length > 0 ? item : { ...item, photo: '', photoFraming: null };
  };
  const anniversaries = content.anniversaries.map(collect);
  const records = content.records.map(collect);
  const json = new TextEncoder().encode(formatBackup({ ...content, anniversaries, records, createdAt }));
  const file = newExportFile(content.selection ? 'selected' : '', passphrase === undefined ? 'zip' : 'hitokoyomi', createdAt);
  const handle = file.open(FileMode.WriteOnly);
  const all = [{ name: DATA_FILE, read: async () => json }, ...sources];
  const total = all.length * 2;
  try {
    const write = async (bytes: Uint8Array) => { await handle.writeBytes(bytes); };
    const sealer = passphrase === undefined ? undefined : await createSealer(deviceCipher, passphrase, write);
    await writeZip(all, createdAt, sealer?.write ?? write, (count) => onProgress(count, total));
    await sealer?.finish();
  } catch (error) {
    handle.close();
    remove(exportFolder());
    throw error;
  }
  handle.close();
  try {
    await inspect(file, passphrase, async () => {}, (done, count) => onProgress(all.length + Math.floor((done / Math.max(1, count)) * all.length), total));
  } catch (error) {
    remove(exportFolder());
    throw error;
  }
  return file;
}

/** ファイルが失われ、バックアップに入れられない写真の数 */
export const countMissingPhotos = (items: readonly { photo: string }[]): number =>
  new Set(items.map(({ photo }) => photo).filter((photo) => photo !== '' && photoFiles(photo).length === 0)).size;

/** 共有するための、文字だけのファイルを作る。 */
export async function createExportFile(extension: string, text: string): Promise<File> {
  const file = newExportFile('selected', extension, new Date());
  try {
    await file.write(text);
  } catch (error) {
    discardExports();
    throw error;
  }
  return file;
}

/** ほかの部品が作ったファイルを、共有用の一時フォルダーへ移す。前の分は消える。 */
export async function moveToExports(from: File, name: string): Promise<File> {
  const file = new File(emptied(exportFolder()), name);
  await from.move(file);
  return file;
}

/** 共有のために作った分を消す。 */
export const discardExports = (): void => remove(exportFolder());

function newExportFile(kind: string, extension: string, now: Date): File {
  const pad = (value: number) => String(value).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const file = new File(emptied(exportFolder()), `${['Hitokoyomi', kind, date].filter((part) => part !== '').join('-')}.${extension}`);
  file.create();
  return file;
}

/** iOS のファイル選択を開く。選ばなければ undefined。選んだファイルは、アプリ内への写しとして渡される。 */
export async function pickBackup(): Promise<File | undefined> {
  // 暗号化したファイルの種類は iOS が知らないので、どのファイルも選べるようにし、中身で見分ける。
  const { result } = await File.pickFileAsync({ mimeTypes: '*/*' });
  return result ?? undefined;
}

/** 選んだファイルの写しを消す。 */
export const discardPicked = (file: File): void => remove(file);

/**
 * 戻す前に、写真も含めて全体を検査する。今のデータにはまだ触れない。問題があれば BackupError を投げる。
 * パスフレーズを入れ直せるよう、locked と passphrase のときだけは、選んだファイルを残す。
 */
export async function openBackup(file: File, passphrase: string | undefined, onProgress: Progress): Promise<OpenedBackup> {
  const folder = emptied(openedPhotos());
  try {
    const result = await inspect(file, passphrase, async (name, bytes) => { await new File(folder, name).write(bytes); }, onProgress);
    remove(file);
    return { ...result, photos: folder };
  } catch (error) {
    remove(folder);
    if (!(error instanceof BackupError && (error.problem === 'locked' || error.problem === 'passphrase'))) remove(file);
    throw error;
  }
}

/** 全体を読んで検査し、写真を1枚ずつ onPhoto に渡す。 */
async function inspect(
  file: File, passphrase: string | undefined, onPhoto: (name: string, bytes: Uint8Array) => Promise<void>, onProgress: Progress,
): Promise<Omit<OpenedBackup, 'photos'>> {
  const handle = file.open(FileMode.ReadOnly);
  const broken = (error: unknown): never => {
    throw error instanceof SealError ? new BackupError(error.problem) : new BackupError('broken');
  };
  try {
    const raw: ZipReader = {
      size: handle.size ?? 0,
      read: (offset, length) => {
        handle.offset = offset;
        return handle.readBytes(length);
      },
    };
    const sealed = await isSealed(raw);
    if (sealed && passphrase === undefined) throw new BackupError('locked');
    if (!sealed && !await startsAsZip(raw)) throw new BackupError('notBackup');
    const zip = sealed ? await openSealed(deviceCipher, raw, passphrase ?? '').catch(broken) : raw;
    const entries = await readZip(zip).catch(broken);
    const data = entries.get(DATA_FILE) ?? entries.get(OLD_DATA_FILE);
    if (!data) throw new BackupError('notBackup');
    const backup = parseBackup(new TextDecoder().decode(await readEntry(zip, data).catch(broken)));
    const photos = [...new Set([...backup.anniversaries, ...backup.records].map((e) => e.photo).filter((photo) => photo !== ''))];
    for (const [i, photo] of photos.entries()) {
      for (const name of [photo, `small-${photo}`]) {
        const entry = entries.get(PHOTOS + name);
        if (!entry && name !== photo) continue; // 書き出したときに、一覧用の写真がなかった
        if (!entry) throw new BackupError('broken');
        const bytes = await readEntry(zip, entry).catch(broken);
        if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new BackupError('broken'); // JPEG ではない
        await onPhoto(name, bytes);
      }
      onProgress(i + 1, photos.length);
    }
    return { backup, photoCount: photos.length };
  } finally {
    handle.close();
  }
}

export const discardOpened = (): void => remove(openedPhotos());

/** 共有のために作り、アプリ内に残っている分も消す。 */
export function discardBackups(): void {
  discardExports();
  discardOpened();
}

function emptied(folder: Directory): Directory {
  if (folder.exists) folder.delete();
  folder.create({ intermediates: true });
  return folder;
}

function remove(target: File | Directory): void {
  try {
    if (target.exists) target.delete();
  } catch {
    // 一時フォルダーなので、残っても iOS が消す
  }
}
