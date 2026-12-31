import { Directory, File, FileMode, Paths } from 'expo-file-system';

import { photoFiles } from '../anniversaries/photos.ts';
import { BackupError, DATA_FILE, formatBackup, parseBackup, type Backup } from './format.ts';
import { readEntry, readZip, writeZip, type ZipReader, type ZipSource } from './zip.ts';

const PHOTOS = 'photos/';

export type Progress = (done: number, total: number) => void;

/** 検査を終え、写真を一時フォルダーに取り出したバックアップ */
export type OpenedBackup = Readonly<{ backup: Backup; photos: Directory; photoCount: number }>;

const exportFolder = () => new Directory(Paths.cache, 'backup-export');
const openedPhotos = () => new Directory(Paths.cache, 'backup-photos');

/** バックアップを一時フォルダーに作る。共有を途中でやめると終わりがわからないので、前の分は次に作るときに消す。 */
export async function createBackup(content: Omit<Backup, 'createdAt'>, onProgress: Progress): Promise<File> {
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
  const folder = emptied(exportFolder());
  const pad = (value: number) => String(value).padStart(2, '0');
  const file = new File(folder, `Annivell-${createdAt.getFullYear()}-${pad(createdAt.getMonth() + 1)}-${pad(createdAt.getDate())}.zip`);
  file.create();
  const handle = file.open(FileMode.WriteOnly);
  try {
    const all = [{ name: DATA_FILE, read: async () => json }, ...sources];
    await writeZip(all, createdAt, (bytes) => handle.writeBytes(bytes), (count) => onProgress(count, all.length));
  } catch (error) {
    handle.close();
    remove(folder);
    throw error;
  }
  handle.close();
  return file;
}

/** iOS のファイル選択を開く。選ばなければ undefined。選んだファイルは、アプリ内への写しとして渡される。 */
export async function pickBackup(): Promise<File | undefined> {
  const { result } = await File.pickFileAsync({ mimeTypes: 'application/zip' });
  return result ?? undefined;
}

/** 戻す前に、写真も含めて全体を検査する。今のデータにはまだ触れない。問題があれば BackupError を投げる。 */
export async function openBackup(file: File, onProgress: Progress): Promise<OpenedBackup> {
  const folder = emptied(openedPhotos());
  const handle = file.open(FileMode.ReadOnly);
  try {
    const zip: ZipReader = {
      size: handle.size ?? 0,
      read: (offset, length) => {
        handle.offset = offset;
        return handle.readBytes(length);
      },
    };
    const entries = await readZip(zip).catch(() => { throw new BackupError('broken'); });
    const data = entries.get(DATA_FILE);
    if (!data) throw new BackupError('notBackup');
    const backup = parseBackup(new TextDecoder().decode(await readEntry(zip, data).catch(() => { throw new BackupError('broken'); })));
    const photos = [...new Set([...backup.anniversaries, ...backup.records].map((e) => e.photo).filter((photo) => photo !== ''))];
    for (const [i, photo] of photos.entries()) {
      for (const name of [photo, `small-${photo}`]) {
        const entry = entries.get(PHOTOS + name);
        if (!entry && name !== photo) continue; // 書き出したときに、一覧用の写真がなかった
        if (!entry) throw new BackupError('broken');
        const bytes = await readEntry(zip, entry).catch(() => { throw new BackupError('broken'); });
        if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new BackupError('broken'); // JPEG ではない
        await new File(folder, name).write(bytes);
      }
      onProgress(i + 1, photos.length);
    }
    return { backup, photos: folder, photoCount: photos.length };
  } catch (error) {
    remove(folder);
    throw error;
  } finally {
    handle.close();
    remove(file);
  }
}

export const discardOpened = (): void => remove(openedPhotos());

/** 共有のために作り、アプリ内に残っている分も消す。 */
export function discardBackups(): void {
  remove(exportFolder());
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
