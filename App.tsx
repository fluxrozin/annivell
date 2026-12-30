// M0 の検証用画面。実機で連絡先 API の挙動を確かめるためのもので、製品の UI ではない。
import {
  addContactsChangeListener, Contact, ContactField, getPermissionsAsync, requestPermissionsAsync,
  type ContactsPermissionResponse,
} from 'expo-contacts';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AppState, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, useColorScheme, View,
} from 'react-native';

import { summarize, toBirthDate, type RawContact } from './src/contacts/birthdayProbe.ts';
import { currentAge, localToday, nextBirthday, type BirthDate, type CivilDate } from './src/domain/date/index.ts';

const FIELDS = [ContactField.FULL_NAME, ContactField.BIRTHDAY, ContactField.NON_GREGORIAN_BIRTHDAY] as const;

type Loaded = { contacts: RawContact[]; milliseconds: number; today: CivilDate };

export default function App() {
  const dark = useColorScheme() === 'dark';
  const [permission, setPermission] = useState<ContactsPermissionResponse>();
  const [loaded, setLoaded] = useState<Loaded>();
  const [changeEvents, setChangeEvents] = useState(0);
  const [showNames, setShowNames] = useState(false);
  const [pickerResult, setPickerResult] = useState('未実行');
  const [error, setError] = useState<string>();
  const latestLoad = useRef(0);

  const run = useCallback(async (label: string, action: () => Promise<void>) => {
    try {
      setError(undefined);
      await action();
    } catch (e) {
      setError(`${label}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }, []);

  const reload = useCallback(
    () => run('読み込み', async () => {
      const load = ++latestLoad.current;
      const current = await getPermissionsAsync();
      const started = Date.now();
      const contacts = current.granted ? await Contact.getAllDetails(FIELDS) : undefined;
      // 後から始まった読み込みがあれば、古い結果で上書きしない。
      if (load !== latestLoad.current) return;
      setPermission(current);
      setLoaded(contacts && { contacts, milliseconds: Date.now() - started, today: localToday() });
    }),
    [run],
  );

  useEffect(() => {
    void reload();
    const contactsSubscription = addContactsChangeListener(() => {
      setChangeEvents((n) => n + 1);
      void reload();
    });
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reload();
    });
    return () => {
      contactsSubscription.remove();
      appStateSubscription.remove();
    };
  }, [reload]);

  const requestAccess = () => run('許可', async () => {
    await requestPermissionsAsync();
    await reload();
  });

  const changeAccess = () => run('許可範囲の変更', async () => {
    setPickerResult('表示中（画面が空白なら不具合）');
    try {
      const added = await Contact.presentAccessPicker();
      setPickerResult(`完了（返却 ${added.length} 件）`);
    } catch (e) {
      setPickerResult('失敗');
      throw e;
    }
    await reload();
  });

  const summary = loaded && summarize(loaded.contacts);
  const people = loaded?.contacts.flatMap((c) => {
    const birth = toBirthDate(c.birthday);
    return birth ? [{ id: c.id, name: c.fullName || '名前なし', birth, next: nextBirthday(birth, loaded.today) }] : [];
  }).sort((a, b) => a.next.daysUntil - b.next.daysUntil);

  const color = { color: dark ? '#fff' : '#111' };
  const row = (label: string, value: string | number) => (
    <View style={styles.row} key={label}>
      <Text style={[styles.label, color]}>{label}</Text>
      <Text style={[styles.value, color]}>{value}</Text>
    </View>
  );
  const section = (title: string, children: ReactNode) => (
    <View style={[styles.section, { backgroundColor: dark ? '#1c1c1e' : '#fff' }]}>
      <Text accessibilityRole="header" style={[styles.title, color]}>{title}</Text>
      {children}
    </View>
  );

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ backgroundColor: dark ? '#000' : '#f2f2f7' }}
      contentContainerStyle={styles.content}
    >
      <StatusBar style="auto" />
      <Text style={[styles.heading, color]}>Annivell 連絡先の検証</Text>
      {error !== undefined && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}

      {section('権限', <>
        {row('iOS', String(Platform.Version))}
        {row('状態', permission?.status ?? '確認中')}
        {row('範囲', permission?.accessPrivileges ?? '不明')}
        {permission && !permission.granted && permission.canAskAgain && <Button title="連絡先を許可する" onPress={requestAccess} />}
        {permission && !permission.granted && !permission.canAskAgain &&
          <Button title="設定アプリを開く" onPress={() => run('設定', () => Linking.openSettings())} />}
        {permission?.accessPrivileges === 'limited' && <Button title="許可範囲を変更する" onPress={changeAccess} />}
        {row('許可範囲の変更画面', pickerResult)}
      </>)}

      {summary && section('集計（個人情報なし）', <>
        {row('読めた連絡先', summary.total)}
        {row('誕生日：生年あり', summary.withYear)}
        {row('誕生日：生年なし', summary.withoutYear)}
        {row('うち1604年', summary.year1604)}
        {row('不正な日付', summary.invalid)}
        {Object.entries(summary.nonGregorian).map(([calendar, count]) => row(`別の暦：${calendar}`, count))}
        {row('別の暦の誕生日だけ', summary.nonGregorianOnly)}
        {row('読み込み時間', `${loaded.milliseconds} ms`)}
        {row('変更通知の回数', changeEvents)}
        <Button title="再読み込み" onPress={reload} />
      </>)}

      {loaded && people && section('誕生日', <>
        <View style={styles.row}>
          <Text style={[styles.label, color]}>名前と日付を表示（共有しないこと）</Text>
          <Switch accessibilityLabel="名前と日付を表示" value={showNames} onValueChange={setShowNames} />
        </View>
        {showNames && people.slice(0, 50).map((p) => (
          <View key={p.id} style={styles.person}>
            <Text style={[styles.value, color]}>{p.name}</Text>
            <Text style={color}>{describe(p.birth, p.next.daysUntil, loaded.today)}</Text>
          </View>
        ))}
        {showNames && people.length > 50 && <Text style={color}>ほか {people.length - 50} 件</Text>}
      </>)}
    </ScrollView>
  );
}

function describe(birth: BirthDate, daysUntil: number, today: CivilDate): string {
  const age = currentAge(birth, today);
  const date = `${birth.year === undefined ? '' : `${birth.year}/`}${birth.month}/${birth.day}`;
  return `${date}・${daysUntil === 0 ? '今日' : `あと${daysUntil}日`}・${age === undefined ? '年齢不明' : `現在${age}歳`}`;
}

function Button({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  heading: { fontSize: 24, fontWeight: '700' },
  section: { borderRadius: 12, padding: 16, gap: 10 },
  title: { fontSize: 17, fontWeight: '600' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  label: { flexShrink: 1, fontSize: 15 },
  value: { flexShrink: 1, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  person: { gap: 2 },
  button: { backgroundColor: '#2f6f62', borderRadius: 10, minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  pressed: { opacity: 0.7 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  error: { color: '#d70015', fontSize: 15 },
});
