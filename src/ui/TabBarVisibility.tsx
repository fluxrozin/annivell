import { useIsFocused } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const HiddenContext = createContext(false);
const SetHiddenContext = createContext<(hidden: boolean) => void>(() => {});

export function TabBarVisibilityProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  return (
    <SetHiddenContext value={setHidden}>
      <HiddenContext value={hidden}>{children}</HiddenContext>
    </SetHiddenContext>
  );
}

export const useTabBarHidden = (): boolean => useContext(HiddenContext);

/** この画面が見えている間だけ、タブバーを隠す。通知などで別の画面へ移ったら戻す。 */
export function useHideTabBar(): void {
  const setHidden = useContext(SetHiddenContext);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return undefined;
    setHidden(true);
    return () => setHidden(false);
  }, [focused, setHidden]);
}
