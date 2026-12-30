import { useLocalSearchParams } from 'expo-router';

import type { Anniversary } from '../domain/anniversaries/index.ts';
import { useAnniversaries } from './AnniversariesProvider.tsx';

/** 画面の経路にある id の記念日。消された後などで見つからなければ undefined。 */
export function useSelectedAnniversary(): Anniversary | undefined {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { anniversaries } = useAnniversaries();
  return anniversaries.status === 'ready' ? anniversaries.events.find((e) => e.id === id) : undefined;
}
