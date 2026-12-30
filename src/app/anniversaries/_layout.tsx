import { Stack } from 'expo-router';

import { TabStack } from '../../ui/TabStack.tsx';

export default function AnniversariesLayout() {
  return (
    <TabStack>
      <Stack.Screen name="edit" options={{ presentation: 'modal' }} />
      <Stack.Screen name="share" options={{ presentation: 'modal' }} />
    </TabStack>
  );
}

// 通知から詳細を直接開いたときも、一覧へ戻れるようにする。
export const unstable_settings = { anchor: 'index' };
