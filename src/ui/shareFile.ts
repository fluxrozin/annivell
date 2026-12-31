import { Share } from 'react-native';

/** 共有シートを開く。共有や保存を終えたら true。閉じただけ、または失敗なら false。 */
export async function shareFile(path: string): Promise<boolean> {
  try {
    // 共有先を選んだ後に取り消すと、完了が返らない。その場合の一時ファイルは、アプリの終了後に消える。
    const { action } = await Share.share({ url: path.startsWith('file://') ? path : `file://${path}` });
    return action === Share.sharedAction;
  } catch {
    return false; // 共有先での失敗は、iOS が知らせる
  }
}
