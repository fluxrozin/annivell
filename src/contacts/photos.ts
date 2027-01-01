import { Contact } from 'expo-contacts';
import { useEffect, useState } from 'react';

import type { ContactsState } from './load.ts';

const cache = new Map<string, Promise<string | null>>();
/** 写真は同じ名前のファイルに書き直される。URI に付けて、変わった写真を読み直させる */
let version = 0;

export function clearPhotoCache(): void {
  cache.clear();
  version += 1;
}

function loadPhoto(id: string): Promise<string | null> {
  let photo = cache.get(id);
  if (!photo) {
    const suffix = `?v=${version}`;
    photo = new Contact(id).getThumbnail().then((uri) => uri && uri + suffix, () => null);
    cache.set(id, photo);
  }
  return photo;
}

/** 表示する行の写真だけを読み込む。写真がなければ undefined。contacts が変わったら（連絡先の編集の後など）読み直す。 */
export function useContactPhoto(id: string, enabled: boolean, contacts: ContactsState): string | undefined {
  const [photo, setPhoto] = useState<{ id: string; uri: string | null }>();
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    void loadPhoto(id).then((uri) => {
      if (current) setPhoto({ id, uri });
    });
    return () => {
      current = false;
    };
  }, [id, enabled, contacts]);
  return enabled && photo?.id === id ? (photo.uri ?? undefined) : undefined;
}
