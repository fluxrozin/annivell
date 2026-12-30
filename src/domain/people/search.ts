import type { Person } from './person.ts';

/** 大小文字、全半角、ひらがな・カタカナ、欧文のアクセント記号の違いをなくす。検索専用で、表示には使わない。 */
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // 欧文のアクセントのみ。濁点・半濁点（U+3099, U+309A）は残す
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

/** 空白区切りの語をすべて含む人だけを残す。「やまだ たろう」と「山田太郎」のような空白の有無は無視する。 */
export function searchPeople(people: readonly Person[], query: string): readonly Person[] {
  const words = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return people;
  return people.filter((p) => {
    const fields = [p.name, p.organization, p.phoneticName, p.nickname]
      .filter((f) => f !== undefined)
      .map((f) => normalizeForSearch(f).replace(/\s+/g, ''));
    return words.every((word) => fields.some((field) => field.includes(word)));
  });
}
