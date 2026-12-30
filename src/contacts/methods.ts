import type { Strings } from '../i18n/strings.ts';

export type ContactAction = Readonly<{ kind: 'call' | 'message' | 'mail'; url: string }>;

/** 電話番号またはメールアドレス1件。actions が空なら、コピーだけができる。 */
export type ContactMethod = Readonly<{ id: string; label: string; value: string; actions: readonly ContactAction[] }>;

type RawMethod = Readonly<{ id: string; label?: string | null | undefined; value?: string | null | undefined }>;

export function toMethods(
  raw: readonly RawMethod[], toActions: (value: string, label: string) => readonly ContactAction[],
): ContactMethod[] {
  return raw.flatMap((method) => {
    const value = method.value?.trim();
    const label = method.label?.trim() || 'other';
    return value ? [{ id: method.id, label, value, actions: toActions(value, label) }] : [];
  });
}

/** FAX にはメッセージを送れない。固定電話は番号だけでは見分けられないため、区別しない。 */
export function phoneActions(value: string, label: string): readonly ContactAction[] {
  const number = dialNumber(value);
  if (number === undefined) return [];
  const isFax = /fax|ファックス|ファクス/i.test(label.normalize('NFKC'));
  return [{ kind: 'call', url: `tel:${number}` }, ...(isFax ? [] : [{ kind: 'message', url: `sms:${number}` } as const])];
}

/** 内線と、「+81 (0)」のように国番号の後では押さない0は除く。英字などが残る番号は、かけ間違いを防ぐため発信できないものとして扱う。 */
export function dialNumber(number: string): string | undefined {
  const main = number.normalize('NFKC').replace(/\s*(内線|ext|x\s*\d).*$/i, '').replace(/^(\s*\+.*?)\(0\)/, '$1');
  const digits = main.replace(/[\s().\-‐‑‒–—−ー・/\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  return /^\+?\d+$/.test(digits) ? digits : undefined;
}

export const mailActions = (address: string): readonly ContactAction[] =>
  /^\S+@\S+$/.test(address) ? [{ kind: 'mail', url: `mailto:${encodeURIComponent(address).replaceAll('%40', '@')}` }] : [];

/** iOS の決まった種類は表示言語に直し、自分で付けた名前はそのまま出す。 */
export function methodLabel(label: string, s: Strings): string {
  const known = Object.entries(s.contactLabels).find(([key]) => key === label);
  return known ? known[1] : label.replace(/^_\$!<(.*)>!\$_$/, '$1');
}
