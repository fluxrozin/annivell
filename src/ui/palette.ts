import type { Accent } from '../domain/accent.ts';

const light = {
  background: '#f3f5f4', card: '#ffffff', text: '#14201d', secondary: '#55635f', placeholder: '#6a7672', disabled: '#98a3a0', separator: '#d9dfdd',
  soon: '#9a4a12', destructive: '#b3261e',
};
const dark: typeof light = {
  background: '#0e1312', card: '#1a2120', text: '#f1f5f4', secondary: '#a4b2ae', placeholder: '#87948f', disabled: '#697571', separator: '#2e3836',
  soon: '#f2a873', destructive: '#ff8a80',
};

/** avatar は、写真の代わりに頭文字を出すときの背景。橙と赤は、近い日と削除の色に使うため選べない。 */
type AccentColors = Readonly<{ accent: string; accentText: string; avatar: string }>;

const ACCENT_COLORS: Record<Accent, Readonly<{ light: AccentColors; dark: AccentColors }>> = {
  green: {
    light: { accent: '#1f6658', accentText: '#ffffff', avatar: '#d8e5e1' },
    dark: { accent: '#7cc9b8', accentText: '#08211c', avatar: '#2b3d39' },
  },
  blue: {
    light: { accent: '#1d5fa8', accentText: '#ffffff', avatar: '#d8e3f0' },
    dark: { accent: '#8fbdf0', accentText: '#0a1c30', avatar: '#283a4e' },
  },
  indigo: {
    light: { accent: '#4248a8', accentText: '#ffffff', avatar: '#dfe0f2' },
    dark: { accent: '#b0b4f5', accentText: '#14163a', avatar: '#32355a' },
  },
  purple: {
    light: { accent: '#7440a0', accentText: '#ffffff', avatar: '#e8dff0' },
    dark: { accent: '#d0a8ec', accentText: '#261038', avatar: '#43324f' },
  },
  pink: {
    light: { accent: '#a3356b', accentText: '#ffffff', avatar: '#f1dde6' },
    dark: { accent: '#f0a3c4', accentText: '#3a0e22', avatar: '#4f303e' },
  },
};

/** 半透明のタブでは、選択部分の背景が一覧の地色より中間色に近づく。 */
export const TAB_COLORS = {
  green: { light: '#103e35', dark: '#99e6d4' },
  blue: { light: '#103971', dark: '#acd6ff' },
  indigo: { light: '#292c78', dark: '#ced1ff' },
  purple: { light: '#532478', dark: '#e3c8ff' },
  pink: { light: '#6e1945', dark: '#ffc2db' },
} as const satisfies Record<Accent, { light: string; dark: string }>;

export type Theme = typeof light & AccentColors;

export function themeOf(accent: Accent, scheme: 'light' | 'dark'): Theme {
  return { ...(scheme === 'dark' ? dark : light), ...ACCENT_COLORS[accent][scheme] };
}
