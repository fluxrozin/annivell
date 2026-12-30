import type { Strings } from '../i18n/strings.ts';

/** 電話番号またはメールアドレス1件。url がなければ、表示だけにする。 */
export type ContactMethod = Readonly<{ id: string; label: string; value: string; url: string | undefined }>;

type RawMethod = Readonly<{ id: string; label?: string | null | undefined; value?: string | null | undefined }>;

export function toMethods(raw: readonly RawMethod[], toUrl: (value: string) => string | undefined): ContactMethod[] {
  return raw.flatMap(({ id, label, value }) => {
    const text = value?.trim();
    return text ? [{ id, label: label?.trim() || 'other', value: text, url: toUrl(text) }] : [];
  });
}

/** 内線と、「+81 (0)」のように国番号の後では押さない0は除く。英字などが残る番号は、かけ間違いを防ぐため発信できないものとして扱う。 */
export function phoneUrl(number: string): string | undefined {
  const main = number.normalize('NFKC').replace(/\s*(内線|ext|x\s*\d).*$/i, '').replace(/^(\s*\+.*?)\(0\)/, '$1');
  const digits = main.replace(/[\s().\-‐‑‒–—−ー・/\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  return /^\+?\d+$/.test(digits) ? `tel:${digits}` : undefined;
}

export const mailUrl = (address: string): string | undefined =>
  /^\S+@\S+$/.test(address) ? `mailto:${encodeURIComponent(address).replaceAll('%40', '@')}` : undefined;

/** iOS の決まった種類は表示言語に直し、自分で付けた名前はそのまま出す。 */
export function methodLabel(label: string, s: Strings): string {
  const known = Object.entries(s.contactLabels).find(([key]) => key === label);
  return known ? known[1] : label.replace(/^_\$!<(.*)>!\$_$/, '$1');
}
