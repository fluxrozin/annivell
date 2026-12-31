import { requireOptionalNativeModule } from 'expo';

/** 段階7の試し。起動した時刻だけを共有の領域に書く。前のビルドには部品がないので、その場合は何もしない。 */
export function writeTrial(): void {
  const store = requireOptionalNativeModule<{ write: (key: string, value: string) => boolean }>('SharedStore');
  const ok = store?.write('trial', new Date().toLocaleTimeString('ja-JP'));
  console.log(`shared store: ${ok ?? 'not built'}`);
}
