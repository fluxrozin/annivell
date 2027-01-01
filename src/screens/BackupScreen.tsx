import { Stack } from 'expo-router';

import { useSettings } from '../settings/SettingsProvider.tsx';
import { PageScroll } from '../ui/PageScroll.tsx';
import { CreateBackup } from './backup/CreateBackup.tsx';
import { RestoreBackup } from './backup/RestoreBackup.tsx';
import { useBackupTask } from './backup/useBackupTask.ts';

/** 記念日・写真・設定を1つのファイルに書き出し、そこから戻す。 */
export function BackupScreen() {
  const { s } = useSettings().i18n;
  const task = useBackupTask();
  return (
    <>
      <PageScroll form keyboardDismissMode="none" gap={28}>
        <CreateBackup task={task} />
        <RestoreBackup task={task} />
      </PageScroll>
      <Stack.Screen options={{ title: s.backup }} />
    </>
  );
}
