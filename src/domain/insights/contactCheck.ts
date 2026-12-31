import { compareByName, type NamedContact } from '../people/index.ts';
import { normalizeForSearch } from '../search.ts';

export type ContactCheck = Readonly<{
  noYear: readonly NamedContact[];
  /** 氏名が同じ2人以上。同姓同名の別人かもしれない */
  duplicates: readonly (readonly NamedContact[])[];
}>;

/** 直した方がよさそうな連絡先。氏名は、空白、全半角、かなの違いを無視して比べる。 */
export function checkContacts(everyone: readonly NamedContact[]): ContactCheck {
  const sorted = [...everyone].sort(compareByName);
  const byName = new Map<string, NamedContact[]>();
  for (const contact of sorted) {
    const key = normalizeForSearch(contact.name ?? '').replace(/\s/g, '');
    if (key !== '') byName.set(key, [...(byName.get(key) ?? []), contact]);
  }
  return {
    noYear: sorted.filter(({ birth }) => birth && birth.year === undefined),
    duplicates: [...byName.values()].filter((same) => same.length > 1),
  };
}
