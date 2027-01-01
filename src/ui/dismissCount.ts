type Route = Readonly<{ name: string; params?: object | undefined }>;

/**
 * 記念日を消した編集画面から、いくつ戻るか。その記念日の画面を最初に開いたところの、1つ手前まで戻る。
 * 人物の画面を経て同じ記念日を開き直していても、消した記念日の画面を残さない。
 */
export function dismissCount(routes: readonly Route[], id: string): number {
  const first = routes.findIndex(({ name, params }) => name.startsWith('anniversary/') && params !== undefined && 'id' in params && params.id === id);
  return Math.max(1, first < 0 ? 1 : routes.length - first);
}
