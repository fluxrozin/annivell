export const ACCENTS = ['green', 'blue', 'indigo', 'purple', 'pink'] as const;
/** アプリのテーマカラー。色そのものは ui/palette.ts で決める */
export type Accent = (typeof ACCENTS)[number];
