import { useLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';

import { createI18n, type I18n } from '../i18n/i18n.ts';
import { readSettings, SETTINGS_KEY } from './readSettings.ts';
import { parseSettings, type Settings } from './settings.ts';
import { useSaved } from './useSaved.ts';

type Value = Readonly<{
  settings: Settings;
  /** 保存済みの設定を読めず、既定値になっている。この間は、通知の予約とウィジェットを変えてはならない */
  unread: boolean;
  update: (change: Partial<Settings>) => void;
  /** バックアップの内容に入れ替える。保存できなければ例外を投げ、元のまま残す */
  replace: (settings: Settings) => void;
  i18n: I18n;
}>;

const DEFAULTS = parseSettings(null);
const SettingsContext = createContext<Value | undefined>(undefined);

/** iOS の画面全体に適用する。標準のタブバー、メニュー、キーボードの色も変わる。 */
function applyAppearance(appearance: Settings['appearance']): void {
  Appearance.setColorScheme(appearance === 'system' ? 'auto' : appearance);
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const locales = useLocales();
  const i18n = useMemo(() => createI18n(locales.map((l) => l.languageTag)), [locales]);
  const { value: settings, unread, change, replace } = useSaved(SETTINGS_KEY, readSettings, JSON.stringify, DEFAULTS, i18n.s);
  useState(() => applyAppearance(settings.appearance)); // 最初の描画から指定の色にする

  const update = useCallback((part: Partial<Settings>) => void change((current) => ({ ...current, ...part })), [change]);

  useEffect(() => applyAppearance(settings.appearance), [settings.appearance]);

  const value = useMemo(() => ({ settings, unread, update, replace, i18n }), [settings, unread, update, replace, i18n]);
  return <SettingsContext value={value}>{children}</SettingsContext>;
}

export function useSettings(): Value {
  const value = useContext(SettingsContext);
  if (!value) throw new Error('SettingsProvider is missing');
  return value;
}
