import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';

/** 全画面用の長辺と、一覧用の短辺（ピクセル）。拡大して使えるよう、画面より大きめにする。 */
const FULL_SIZE = 3200;
const THUMBNAIL_SIZE = 320;

// アプリを入れ直すと絶対パスが変わるため、記念日にはファイル名だけを保存する。
const directory = () => new Directory(Paths.document, 'anniversary-photos');
/** 選んだだけで、まだ保存していない写真。編集の画面が開いている間は消さない */
const drafts = new Set<string>();
const thumbnailName = (photo: string) => `small-${photo}`;

/**
 * iOS の写真選択を開き、縮小した写しをアプリ内に作って、そのファイル名を返す。選ばなければ undefined。
 * 写真ライブラリへの許可は要らない。作り直すので、撮影場所などの付加情報は残らない。
 */
export async function pickPhoto(): Promise<string | undefined> {
  const picked = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return undefined;
  const { uri, width, height } = asset;
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
  drafts.add(name);
  try {
    const folder = directory();
    folder.create({ intermediates: true, idempotent: true });
    await saveResized(uri, width, height, FULL_SIZE / Math.max(width, height), new File(folder, name));
    await saveResized(uri, width, height, THUMBNAIL_SIZE / Math.min(width, height), new File(folder, thumbnailName(name)));
    return name;
  } catch (error) {
    drafts.delete(name);
    throw error;
  } finally {
    deleteQuietly(new File(uri)); // 選択時に一時フォルダーへ写された元の写真
  }
}

/** 編集の画面を閉じたら呼ぶ。保存しなかった写真は、次の整理で消える。 */
export function releaseDrafts(photos: readonly string[]): void {
  for (const photo of photos) drafts.delete(photo);
}

async function saveResized(uri: string, width: number, height: number, ratio: number, destination: File): Promise<void> {
  const scale = Math.min(1, ratio); // 小さい写真は拡大しない
  const image = await ImageManipulator.manipulate(uri)
    .resize({ width: Math.round(width * scale), height: Math.round(height * scale) })
    .renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  await new File(saved.uri).move(destination);
}

/** 表示に使う場所。写真がない、またはファイルが失われていれば undefined。 */
export function photoUri(photo: string, size: 'full' | 'thumbnail'): string | undefined {
  if (photo === '') return undefined;
  const file = new File(directory(), size === 'full' ? photo : thumbnailName(photo));
  return file.exists ? file.uri : undefined;
}

/** 書き出す写真。全画面用がなければ空。一覧用だけがなければ、全画面用だけを返す。 */
export function photoFiles(photo: string): readonly File[] {
  if (photo === '') return [];
  const full = new File(directory(), photo);
  const thumbnail = new File(directory(), thumbnailName(photo));
  if (!full.exists) return [];
  return thumbnail.exists ? [full, thumbnail] : [full];
}

/**
 * バックアップから取り出した写真を移す。すでにあるものはそのまま使う。
 * 取り出した写真が iOS の整理などで消えていたら、何も移さずに例外を投げる。
 * 移してから記念日を保存するまでの間に消されないよう、待たずに続けて行う。
 */
export function adoptPhotos(from: Directory, photos: readonly string[]): void {
  const folder = directory();
  folder.create({ intermediates: true, idempotent: true });
  const needed = photos.filter((photo) => photo !== '');
  if (needed.some((photo) => !new File(from, photo).exists && !new File(folder, photo).exists)) throw new Error('Photos are missing');
  for (const name of needed.flatMap((photo) => [photo, thumbnailName(photo)])) {
    const source = new File(from, name);
    const destination = new File(folder, name);
    if (source.exists && !destination.exists) source.moveSync(destination);
  }
}

/** どの記念日からも使われていない写真を消す。編集を取り消したときに残ったものも、ここで消える。 */
export function deleteUnusedPhotos(used: readonly string[]): void {
  try {
    const folder = directory();
    if (!folder.exists) return;
    const keep = new Set([...used, ...drafts].flatMap((photo) => [photo, thumbnailName(photo)]));
    for (const file of folder.list()) if (file instanceof File && !keep.has(file.name)) deleteQuietly(file);
  } catch {
    // 次に開いたときにやり直す
  }
}

function deleteQuietly(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // 消せなくても、記念日の操作は続ける
  }
}
