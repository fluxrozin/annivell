import { TabStack } from '../../ui/TabStack.tsx';

export default function BirthdaysLayout() {
  return <TabStack modals={['anniversary/edit', 'anniversary/record', 'anniversary/share', 'person/edit', 'person/share']} />;
}

// 通知から詳細を直接開いたときも、一覧へ戻れるようにする。
export const unstable_settings = { anchor: 'index' };
