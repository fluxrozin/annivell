import { requireOptionalNativeModule } from 'expo';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { photoUri } from '../anniversaries/photos.ts';
import { squareCrop } from './photoCrop.ts';
import type { WidgetContent, WidgetPhoto } from './widgetData.ts';

/** ウィジェットと共有する保管場所（modules/shared-store）。同じ内容を書いたときは false を返す。 */
type SharedStore = Readonly<{
  /** 調べられなければ例外を投げる */
  names: () => string[];
  write: (name: string, value: Uint8Array) => boolean;
  remove: (name: string) => void;
  reload: () => void;
  setAnswers: (start: number, answers: readonly string[]) => void;
}>;

/** 前にビルドしたアプリには、この部品がない。 */
const store = requireOptionalNativeModule<SharedStore>('SharedStore');
const DATA = 'data';
const PHOTO_SIDE = 480;

let last = Promise.resolve();

/** ウィジェットとショートカットの内容を入れ替える。続けて呼ばれたら、順に行う。失敗したら例外を投げる。 */
export function updateWidgets(content: WidgetContent): Promise<void> {
  const next = last.then(() => replace(content));
  last = next.catch(() => {});
  return next;
}

async function replace({ data, photos, answers }: WidgetContent): Promise<void> {
  if (!store) return;
  if (answers) store.setAnswers(data.start, answers);
  const stored = new Set(store.names());
  const missing = new Set<string>();
  let changed = false;
  for (const photo of photos) {
    if (stored.has(photo.name)) continue;
    const bytes = await render(photo).catch(() => undefined); // 写真だけ読めなければ、色の背景にする
    if (bytes) changed = store.write(photo.name, bytes) || changed;
    else missing.add(photo.name);
  }
  const events = data.events.map((event) => (missing.has(event.photo) ? { ...event, photo: '' } : event));
  changed = store.write(DATA, new TextEncoder().encode(JSON.stringify({ ...data, events }))) || changed;
  // 使わなくなった写真を消す。
  const used = new Set([DATA, ...photos.map(({ name }) => name)]);
  for (const name of stored) if (!used.has(name)) store.remove(name);
  if (changed) store.reload();
  // 消せたかどうかは返ってこないので、残っていないことを確かめる。
  if (store.names().some((name) => !used.has(name))) throw new Error('Old widget data remains');
}

/** 調整した位置で正方形に切り出した、小さい写しを作る。 */
async function render({ event }: WidgetPhoto): Promise<Uint8Array | undefined> {
  const uri = photoUri(event.photo, 'full');
  if (uri === undefined) return undefined;
  const source = await ImageManipulator.manipulate(uri).renderAsync();
  const { resize, rotation, crop } = squareCrop(event.photoFraming, source, PHOTO_SIDE);
  const turned = await ImageManipulator.manipulate(source).resize(resize).rotate(rotation).renderAsync();
  const image = await ImageManipulator.manipulate(turned).crop(crop(turned)).renderAsync();
  const file = new File((await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 })).uri);
  try {
    return await file.bytes();
  } finally {
    file.delete();
  }
}
