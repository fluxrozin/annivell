import { Stack } from 'expo-router';

import { TabStack } from '../../ui/TabStack.tsx';

export default function AnniversariesLayout() {
  return (
    <TabStack>
      <Stack.Screen name="edit" options={{ presentation: 'modal' }} />
    </TabStack>
  );
}
