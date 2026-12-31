import Storage from 'expo-sqlite/kv-store';

import { parseSettings, type Settings } from './settings.ts';

export const SETTINGS_KEY = 'settings';

/** 保存場所を読めなければ例外を投げる。 */
export const readSettings = (): Settings => parseSettings(Storage.getItemSync(SETTINGS_KEY));
