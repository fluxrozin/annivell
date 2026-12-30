import { Contact } from 'expo-contacts';
import { useEffect, useState } from 'react';

const cache = new Map<string, Promise<string | null>>();

export function clearPhotoCache(): void {
  cache.clear();
}

function loadPhoto(id: string): Promise<string | null> {
  let photo = cache.get(id);
  if (!photo) {
    photo = new Contact(id).getThumbnail().catch(() => null);
    cache.set(id, photo);
  }
  return photo;
}

/** 表示する行の写真だけを読み込む。写真がなければ undefined。 */
export function useContactPhoto(id: string, enabled: boolean): string | undefined {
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
  }, [id, enabled]);
  return enabled && photo?.id === id ? (photo.uri ?? undefined) : undefined;
}
