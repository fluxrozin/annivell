import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useListedPeople } from '../contacts/MarkedPeopleProvider.tsx';
import { COMMON_KINDS, commonGroups, type CommonKind } from '../domain/insights/index.ts';
import { ZODIAC_SIGNS } from '../domain/people/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { personName } from '../ui/format.ts';
import { ListRow } from '../ui/ListRow.tsx';
import { Segments } from '../ui/Rows.tsx';
import { SectionedList } from '../ui/SectionedList.tsx';
import { useTabPaths } from '../ui/useTabPaths.ts';

/** 誕生日、星座、干支、学年が同じ人をまとめた一覧。学年は日本の区切りなので、日本語のときだけ選べる。 */
export function CommonScreen() {
  const router = useRouter();
  const paths = useTabPaths();
  const { listed } = useListedPeople();
  const { settings: { preferNickname }, i18n } = useSettings();
  const { s } = i18n;
  const [kind, setKind] = useState<CommonKind>('birthday');
  const labels: Record<CommonKind, string> = { birthday: s.birthday, sign: s.zodiac, branch: s.chineseZodiac, grade: s.grade };
  const sections = useMemo(() => {
    const titleOf = (key: number): string => {
      switch (kind) {
        case 'birthday': return i18n.monthDay({ month: Math.floor(key / 100), day: key % 100 });
        case 'sign': return s.signs[ZODIAC_SIGNS[key]!];
        case 'branch': return s.branch(key);
        case 'grade': return s.schoolYearTitle(key);
      }
    };
    return commonGroups(listed, kind).map(({ key, people }) => ({ key: `${kind}-${key}`, title: `${titleOf(key)} · ${s.peopleCount(people.length)}`, data: people }));
  }, [listed, kind, i18n, s]);
  return (
    <>
      <SectionedList
        sections={sections}
        keyOf={(person) => person.id}
        renderItem={(person) => (
          <ListRow
            title={personName(person, preferNickname, s)}
            detail={person.birth.year === undefined ? i18n.monthDay(person.birth) : i18n.fullDate({ ...person.birth, year: person.birth.year })}
            onPress={() => router.push({ pathname: paths.person, params: { id: person.id } })}
          />
        )}
        header={(
          <View style={styles.header}>
            <Segments
              options={COMMON_KINDS.filter((k) => k !== 'grade' || i18n.japaneseCustoms).map((k) => [k, labels[k]] as const)}
              value={kind} onChange={setKind}
            />
          </View>
        )}
        empty={{ title: s.nobodyInCommon, body: s.nobodyInCommonBody }}
      />
      <Stack.Screen options={{ title: s.common }} />
    </>
  );
}

const styles = StyleSheet.create({ header: { padding: 16 } });
