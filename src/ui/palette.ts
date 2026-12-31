export const ACCENTS = ['green', 'blue', 'indigo', 'purple', 'pink'] as const;
/** アプリのテーマカラー */
export type Accent = (typeof ACCENTS)[number];

const light = {
  background: '#f3f5f4', card: '#ffffff', text: '#14201d', secondary: '#55635f', placeholder: '#98a3a0', separator: '#d9dfdd',
  soon: '#9a4a12', destructive: '#b3261e',
};
const dark: typeof light = {
  background: '#0e1312', card: '#1a2120', text: '#f1f5f4', secondary: '#a4b2ae', placeholder: '#697571', separator: '#2e3836',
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

/** 2つの色を混ぜた、不透明な色。ratio は top の割合 */
export function mixColors(base: string, top: string, ratio: number): string {
  const channel = (color: string, i: number) => parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(channel(base, i) * (1 - ratio) + channel(top, i) * ratio).toString(16).padStart(2, '0')).join('')}`;
}

export type Theme = typeof light & AccentColors;

export function themeOf(accent: Accent, scheme: 'light' | 'dark'): Theme {
  return { ...(scheme === 'dark' ? dark : light), ...ACCENT_COLORS[accent][scheme] };
}
