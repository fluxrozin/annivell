type Route = Readonly<{ name: string; params?: object | undefined }>;

/**
 * 記念日か人物を消した編集画面から、いくつ戻るか。消したものの画面を最初に開いたところの、1つ手前まで戻る。
 * 間にほかの画面を挟んで同じものを開き直していても、消したものの画面を残さない。
 */
export function dismissCount(routes: readonly Route[], kind: 'anniversary' | 'person', id: string): number {
  const first = routes.findIndex(({ name, params }) => name.startsWith(`${kind}/`) && params !== undefined && 'id' in params && params.id === id);
  return Math.max(1, first < 0 ? 1 : routes.length - first);
}
