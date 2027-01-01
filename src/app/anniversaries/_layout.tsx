import { TabStack } from '../../ui/TabStack.tsx';

export { ErrorScreen as ErrorBoundary } from '../../ui/ErrorScreen.tsx';

export default function AnniversariesLayout() {
  return <TabStack modals={['edit', 'record', 'share', 'person/edit', 'person/share', 'export']} />;
}

// 通知から詳細を直接開いたときも、一覧へ戻れるようにする。
export const unstable_settings = { anchor: 'index' };
