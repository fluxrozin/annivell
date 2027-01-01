import { useLocales } from 'expo-localization';
import Storage from 'expo-sqlite/kv-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';

import { createI18n, type I18n } from '../i18n/i18n.ts';
import { readSettings, SETTINGS_KEY } from './readSettings.ts';
import { reportUnsaved } from './saveFailure.ts';
import { parseSettings, type Settings } from './settings.ts';

type Value = Readonly<{
  settings: Settings;
  update: (change: Partial<Settings>) => void;
  /** バックアップの内容に入れ替える。保存できなければ例外を投げ、元のまま残す */
  replace: (settings: Settings) => void;
  i18n: I18n;
}>;

const SettingsContext = createContext<Value | undefined>(undefined);

/** 読めなければ既定値で始め、unread を true にする。 */
function load(): Readonly<{ settings: Settings; unread: boolean }> {
  try {
    return { settings: readSettings(), unread: false };
  } catch {
    return { settings: parseSettings(null), unread: true };
  }
}

/** iOS の画面全体に適用する。標準のタブバー、メニュー、キーボードの色も変わる。 */
function applyAppearance(appearance: Settings['appearance']): void {
  Appearance.setColorScheme(appearance === 'system' ? 'auto' : appearance);
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [loaded] = useState(() => {
    const first = load();
    applyAppearance(first.settings.appearance); // 最初の描画から指定の色にする
    return first;
  });
  const [settings, setSettings] = useState(loaded.settings);
  /** 保存済みの設定を読めていない。この間は、既定値で上書きしない */
  const unread = useRef(loaded.unread);
  const locales = useLocales();
  const i18n = useMemo(() => createI18n(locales.map((l) => l.languageTag)), [locales]);
  const { s } = i18n;

  const update = useCallback((change: Partial<Settings>) => {
    if (unread.current) {
      try {
        const saved = readSettings();
        unread.current = false;
        setSettings(saved);
      } catch {
        setSettings((current) => ({ ...current, ...change }));
        reportUnsaved(s);
        return;
      }
    }
    setSettings((current) => {
      const next = { ...current, ...change };
      // 保存できなくても、起動中の表示には反映する。
      Storage.setItemAsync(SETTINGS_KEY, JSON.stringify(next)).catch(() => reportUnsaved(s));
      return next;
    });
  }, [s]);

  const replace = useCallback((next: Settings) => {
    Storage.setItemSync(SETTINGS_KEY, JSON.stringify(next));
    unread.current = false;
    setSettings(next);
  }, []);

  useEffect(() => applyAppearance(settings.appearance), [settings.appearance]);

  const value = useMemo(() => ({ settings, update, replace, i18n }), [settings, update, replace, i18n]);
  return <SettingsContext value={value}>{children}</SettingsContext>;
}

export function useSettings(): Value {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('SettingsProvider is missing');
  return value;
}
