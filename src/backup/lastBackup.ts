import Storage from 'expo-sqlite/kv-store';

const KEY = 'lastBackupAt';

/** 最後にバックアップを作り、共有か保存を終えた時刻。この iPhone だけの記録なので、バックアップには入れない。 */
export function lastBackupAt(): Date | undefined {
  try {
    const time = new Date(Storage.getItemSync(KEY) ?? '');
    return Number.isNaN(time.getTime()) ? undefined : time;
  } catch {
    return undefined;
  }
}

export function recordBackup(): void {
  try {
    Storage.setItemSync(KEY, new Date().toISOString());
  } catch {
    // 日数の表示だけなので、残せなくてもバックアップは使える
  }
}
