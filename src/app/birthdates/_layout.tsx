import { TabStack } from '../../ui/TabStack.tsx';

export default function BirthdatesLayout() {
  return <TabStack modals={['anniversary/edit', 'anniversary/record', 'anniversary/share', 'person/edit', 'person/share']} />;
}
