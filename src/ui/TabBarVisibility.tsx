import { useIsFocused } from 'expo-router';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const HiddenContext = createContext(false);
const SetHiddenContext = createContext<(hidden: boolean) => void>(() => {});
const DarkContext = createContext(false);
const SetDarkContext = createContext<(dark: boolean) => void>(() => {});

export function TabBarVisibilityProvider({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const [dark, setDark] = useState(false);
  return (
    <SetHiddenContext value={setHidden}>
      <SetDarkContext value={setDark}>
        <HiddenContext value={hidden}><DarkContext value={dark}>{children}</DarkContext></HiddenContext>
      </SetDarkContext>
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

/** 暗い写真の上にタブバーが重なっているか */
export const useTabBarOverDark = (): boolean => useContext(DarkContext);

/** この画面が見えている間だけ、選択中のタブを暗い背景用の色にする。ライトの色は、暗い写真の上で読みにくい。 */
export function useDarkBehindTabBar(dark: boolean): void {
  const setDark = useContext(SetDarkContext);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused || !dark) return undefined;
    setDark(true);
    return () => setDark(false);
  }, [focused, dark, setDark]);
}
