import { searchBy } from '../search.ts';

const collator = new Intl.Collator('ja', { sensitivity: 'base', numeric: true });

/** 大小文字と全半角だけが違うタグは、同じものとして扱う。 */
const keyOf = (tag: string): string => tag.normalize('NFKC').toLowerCase();

/** 前後の空白、空のタグ、重複を除き、名前順に並べる。重複は先にあるほうの表記を残す。 */
export function normalizeTags(tags: readonly string[]): readonly string[] {
  const unique = new Map<string, string>();
  for (const tag of tags.map((t) => t.trim())) if (tag !== '' && !unique.has(keyOf(tag))) unique.set(keyOf(tag), tag);
  return [...unique.values()].sort((a, b) => collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0));
}

/** 入力した文字をタグにする。読点やカンマで区切ると、まとめて足せる。使っているタグと同じなら、その表記に合わせる。 */
export function parseTags(text: string, known: readonly string[]): readonly string[] {
  return normalizeTags(text.split(/[,，、\n]+/)).map((tag) => known.find((k) => keyOf(k) === keyOf(tag)) ?? tag);
}

/** 編集中のタグに足す。消す順番がわかるよう、足した順のままにする。 */
export const addTags = (tags: readonly string[], added: readonly string[]): readonly string[] =>
  [...tags, ...added.filter((tag) => !hasTag(tags, tag))];

/**
 * 入力中の文字から、区切りまで入力し終えたタグを取り出す。半角のカンマではすぐに区切る。
 * 「、」と「，」は、日本語の変換を確定する前にも入る。前にひらがながあれば変換の途中かもしれないので、
 * 変換するか、改行キーで確定するまで待つ。
 */
export function takeTags(text: string, known: readonly string[]): Readonly<{ taken: readonly string[]; rest: string }> {
  let end = text.lastIndexOf(',') + 1;
  for (;;) {
    const next = text.slice(end).search(/[、，]/);
    if (next < 0 || /[ぁ-ゖ]/.test(text.slice(end, end + next))) break;
    end += next + 1;
  }
  if (end === 0) return { taken: [], rest: text };
  return { taken: parseTags(text.slice(0, end), known), rest: text.slice(end).trimStart() };
}

/** 入力欄の下に出す候補。まだ付けていないタグのうち、入力した文字を含むもの。 */
export function matchingTags(known: readonly string[], tags: readonly string[], text: string): readonly string[] {
  return searchBy(known.filter((tag) => !hasTag(tags, tag)), text, (tag) => [tag]);
}

/** 記念日で使っているすべてのタグ */
export const tagsOf = (events: readonly Readonly<{ tags: readonly string[] }>[]): readonly string[] =>
  normalizeTags(events.flatMap((e) => e.tags));

export const hasTag = (tags: readonly string[], tag: string): boolean => tags.some((t) => keyOf(t) === keyOf(tag));
