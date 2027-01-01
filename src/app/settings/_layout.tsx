import { TabStack } from '../../ui/TabStack.tsx';

export default function SettingsLayout() {
  return <TabStack modals={['anniversary/edit', 'anniversary/record', 'anniversary/share', 'person/edit', 'person/share']} />;
}

// ウィジェットや通知から直接開いたときも、設定の一覧へ戻れるようにする。
export const unstable_settings = { anchor: 'index' };
