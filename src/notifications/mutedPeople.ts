/** 誕生日を通知しない人の、連絡先の ID だけを保存する。 */
export function parseMutedPeople(json: string | null): ReadonlySet<string> {
  try {
    const value: unknown = JSON.parse(json ?? '[]');
    return new Set(Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}
