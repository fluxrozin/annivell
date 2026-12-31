/** 保存した連絡先の ID を読む。壊れていれば、だれも選んでいないものとして扱う。 */
export function parsePeopleIds(json: string | null): ReadonlySet<string> {
  try {
    const value: unknown = JSON.parse(json ?? '[]');
    return new Set(Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}
