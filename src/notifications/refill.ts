import { BackgroundTaskResult, registerTaskAsync, unregisterTaskAsync } from 'expo-background-task';
import { getLocales } from 'expo-localization';
import { getPermissionsAsync } from 'expo-notifications';
import Storage from 'expo-sqlite/kv-store';
import { defineTask } from 'expo-task-manager';

import { openRepository } from '../anniversaries/openRepository.ts';
import { loadContacts } from '../contacts/load.ts';
import { readStoredPeople } from '../contacts/readStoredPeople.ts';
import { toPerson } from '../domain/people/index.ts';
import { createI18n } from '../i18n/i18n.ts';
import { readSettings } from '../settings/readSettings.ts';
import { anyNotice } from '../settings/settings.ts';
import { updateWidgets } from '../widget/device.ts';
import { widgetContent } from '../widget/widgetData.ts';
import { syncNotifications } from './device.ts';
import { plannedNotifications } from './planned.ts';

const TASK = 'refill-notifications';
const LAST_REFILL_KEY = 'lastBackgroundRefill';
/** 次に動かすまで空ける最短の時間（分）。いつ動かすかは iOS が決める。 */
const INTERVAL_MINUTES = 12 * 60;

/** 画面を使わずに、保存した内容と連絡先から、通知の予約とウィジェットの内容を計算し直す。どれかを読めなければ例外を投げ、今の内容を残す。 */
async function refill(): Promise<void> {
  const settings = readSettings();
  const i18n = createI18n(getLocales().map((l) => l.languageTag));
  const [hidden, mutedPeople, prepared] = [readStoredPeople('hiddenPeople'), readStoredPeople('mutedPeople'), readStoredPeople('preparedMilestones')];
  const { events, people: local } = openRepository().load();
  const contacts = await loadContacts();
  const people = [...(contacts.status === 'ready' ? contacts.people : []), ...local.map(toPerson)].filter((p) => !hidden.has(p.id));
  const source = { settings, i18n, contactsStatus: contacts.status, people, events, now: new Date() };
  const content = widgetContent(source);
  // ウィジェットを更新できなくても、通知は補充する。
  if (content) await updateWidgets(content).catch(() => {});
  const { granted } = await getPermissionsAsync();
  if (!granted || !anyNotice(settings)) return;
  const planned = plannedNotifications({ ...source, mutedPeople, prepared });
  if (!planned) throw new Error('Contacts are not available');
  await syncNotifications(planned);
  Storage.setItemSync(LAST_REFILL_KEY, new Date().toISOString());
}

// アプリが裏で起動されたときは画面が作られないことがあるので、起動ファイルから読み込んで登録する。
defineTask(TASK, async () => {
  try {
    await refill();
    return BackgroundTaskResult.Success;
  } catch {
    return BackgroundTaskResult.Failed;
  }
});

/** 通知かウィジェットを使っている間だけ、補充を iOS に頼む。頼めなくても、アプリを開けば補充される。 */
export async function setBackgroundRefill(on: boolean): Promise<void> {
  try {
    await (on ? registerTaskAsync(TASK, { minimumInterval: INTERVAL_MINUTES }) : unregisterTaskAsync(TASK));
  } catch {
    // 通知切れの予告があるので、知らせない
  }
}

/** アプリを閉じている間に、最後に補充した時刻 */
export function lastBackgroundRefill(): Date | undefined {
  try {
    const time = new Date(Storage.getItemSync(LAST_REFILL_KEY) ?? '');
    return Number.isNaN(time.getTime()) ? undefined : time;
  } catch {
    return undefined;
  }
}
