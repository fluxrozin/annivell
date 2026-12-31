import { TabStack } from '../../ui/TabStack.tsx';

export default function SettingsLayout() {
  return <TabStack modals={['anniversary/edit', 'anniversary/record', 'anniversary/share', 'person/edit', 'person/share']} />;
}
