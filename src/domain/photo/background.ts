/** 写真のない記念日の背景。明るいパステル調の色から、白い文字を載せる少し濃い色へ変わる。 */
export type Background = Readonly<{ top: string; bottom: string }>;

/** 明るさを優先し、白い文字の後ろには TEXT_SHADE の濃さの黒を重ねる。 */
export const BACKGROUNDS = {
  coral: { top: '#fae2df', bottom: '#ca857e' },
  apricot: { top: '#fbe8d9', bottom: '#ca8f61' },
  lemon: { top: '#f8eece', bottom: '#b49745' },
  lime: { top: '#ecf2d4', bottom: '#94a654' },
  mint: { top: '#dff2e5', bottom: '#6caa82' },
  aqua: { top: '#daf2ef', bottom: '#58a7a2' },
  sky: { top: '#ddeef9', bottom: '#679fc4' },
  periwinkle: { top: '#e3e8fb', bottom: '#8291cc' },
  lilac: { top: '#ece4fa', bottom: '#9d82c7' },
  orchid: { top: '#f7e3f5', bottom: '#bc80b6' },
  pink: { top: '#fbe2ec', bottom: '#cd80a2' },
  gray: { top: '#eaecee', bottom: '#8f969c' },
} as const satisfies Record<string, Background>;

/** 文字の後ろに重ねる黒の濃さ。どの色でも、白い文字のコントラスト比が4.5以上になる。CounterWidget.swift と同じにする */
export const TEXT_SHADE = 0.45;

export type BackgroundName = keyof typeof BACKGROUNDS;
export const BACKGROUND_NAMES = Object.keys(BACKGROUNDS) as BackgroundName[];

/** 色を選んでいない記念日の色。id から決めるので、同じ記念日ならいつも同じ色になる。 */
export function defaultBackground(id: string): BackgroundName {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 1_000_003;
  return BACKGROUND_NAMES[hash % BACKGROUND_NAMES.length] ?? 'gray';
}

/** 新しい記念日に、最初に割り当てる色。 */
export const randomBackground = (random: () => number = Math.random): BackgroundName =>
  BACKGROUND_NAMES[Math.floor(random() * BACKGROUND_NAMES.length)] ?? 'gray';

/** 保存した色の名前を読む。空や知らない名前は null（id から決める）。 */
export const parseBackground = (text: unknown): BackgroundName | null => BACKGROUND_NAMES.find((name) => name === text) ?? null;
