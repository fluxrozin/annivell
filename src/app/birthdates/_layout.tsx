import { TabStack } from '../../ui/TabStack.tsx';

export { ErrorScreen as ErrorBoundary } from '../../ui/ErrorScreen.tsx';

export default function BirthdatesLayout() {
  return <TabStack modals={['anniversary/edit', 'anniversary/record', 'anniversary/share', 'person/edit', 'person/share']} />;
}

// どの画面を直接開いても、一覧へ戻れるようにする。
export const unstable_settings = { anchor: 'index' };
