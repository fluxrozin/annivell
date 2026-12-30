import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

import { textScale, type TextScale } from './textScale.ts';

export function useTextScale(): TextScale {
  const { width, fontScale } = useWindowDimensions();
  return useMemo(() => textScale(width, fontScale), [width, fontScale]);
}
