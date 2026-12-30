import type { PlannedNotification } from './content.ts';

export type Scheduled = Readonly<{ id: string; key: string }>;

/** 端末の通知の予約。端末では expo-notifications、テストでは代用品を渡す。 */
export type Scheduler = Readonly<{
  scheduled: () => Promise<readonly Scheduled[]>;
  /** key は内容が変わったかを見分けるために、通知と一緒に残す。 */
  schedule: (notification: PlannedNotification, key: string) => Promise<void>;
  cancel: (id: string) => Promise<void>;
}>;

export const keyOf = ({ hour, minute, title, body, path }: PlannedNotification): string =>
  JSON.stringify([hour, minute, title, body, path]);

/**
 * 端末の予約を plan に一致させる関数を作る。変わったものだけを取り消し・予約するので、途中で止まっても残りは失われない。
 * 続けて呼ばれたときは1つずつ順に行い、待っている間に古くなったものは飛ばす。
 */
export function createSync(scheduler: Scheduler): (plan: readonly PlannedNotification[]) => Promise<void> {
  let latest = 0;
  let queue: Promise<void> = Promise.resolve();

  async function run(plan: readonly PlannedNotification[], isLatest: () => boolean): Promise<void> {
    const current = new Map((await scheduler.scheduled()).map(({ id, key }) => [id, key]));
    const wanted = new Set(plan.map((n) => n.id));
    // 上限を超えないよう、先に取り消す。
    for (const id of current.keys()) if (isLatest() && !wanted.has(id)) await scheduler.cancel(id);
    for (const notification of plan) {
      const key = keyOf(notification);
      if (isLatest() && current.get(notification.id) !== key) await scheduler.schedule(notification, key);
    }
  }

  return (plan) => {
    const turn = ++latest;
    const isLatest = () => turn === latest;
    const result = queue.then(() => (isLatest() ? run(plan, isLatest) : undefined));
    queue = result.catch(() => {});
    return result;
  };
}
