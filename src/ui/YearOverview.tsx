import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ringSlot, type YearCounts } from '../domain/calendar/index.ts';
import type { CivilDate } from '../domain/date/index.ts';
import { useSettings } from '../settings/SettingsProvider.tsx';
import { mixColors } from './palette.ts';
import { useTheme } from './theme.ts';

/** 画面の左右の余白と、枠の内側の余白 */
const MARGINS = 2 * (16 + 12);
const MAX_WIDTH = 420;
const LABEL_WIDTH = 24;

/** 濃さの段階。1件、2件、3件、4件以上 */
const LEVELS = [0.35, 0.55, 0.78, 1];
const levelOf = (count: number) => LEVELS[Math.min(count, LEVELS.length) - 1] ?? 0;

/**
 * 1年を、時計回りの円環と、日ごとの濃淡で見せる。同じ内容を月ごとの件数でも出すので、読み上げからは外す。
 */
export function YearOverview({ year, counts, today }: { year: number; counts: YearCounts; today: CivilDate }) {
  const width = Math.min(useWindowDimensions().width - MARGINS, MAX_WIDTH);
  const theme = useTheme();
  return (
    <View accessibilityElementsHidden style={styles.all}>
      <View style={[styles.card, { backgroundColor: theme.card }]}><Ring year={year} counts={counts} today={today} size={width} /></View>
      <View style={[styles.card, { backgroundColor: theme.card }]}><DayShades year={year} counts={counts} today={today} width={width} /></View>
    </View>
  );
}

/** 帯の1か月を、この数の短い四角でつないで丸く見せる */
const BAND_PIECES = 12;
/** 帯の色に混ぜるテーマカラーの割合。奇数月と偶数月で変え、月の境目を示す */
const BAND_TINTS = [0.12, 0.34] as const;

/** 1月1日を真上にした円環。月ごとに濃淡を交互に塗った帯へ、7〜8日ずつまとめた点を置き、2件以上は件数を書く。 */
function Ring({ year, counts, today, size }: { year: number; counts: YearCounts; today: CivilDate; size: number }) {
  const { i18n } = useSettings();
  const theme = useTheme();
  const step = (2 * Math.PI) / counts.slots.length;
  const radius = size / 2 / (1 + step * 0.7);
  const band = radius * step * 1.4;
  const dot = radius * step * 0.94; // 隣の点と重ならない大きさ
  const pieces = 12 * BAND_PIECES;
  const tints = BAND_TINTS.map((ratio) => mixColors(theme.card, theme.accent, ratio));
  const current = year === today.year ? ringSlot(today) : undefined;
  const place = (angle: number, distance: number, width: number, height = width) => ({
    left: size / 2 + Math.sin(angle) * distance - width / 2, top: size / 2 - Math.cos(angle) * distance - height / 2, width, height,
  });
  return (
    <View style={{ width: size, height: size }}>
      {Array.from({ length: pieces }, (_, i) => {
        const angle = ((i + 0.5) * 2 * Math.PI) / pieces;
        // 外側の端でもすき間が出ない幅にする。
        const width = (2 * Math.PI * (radius + band / 2)) / pieces + 0.5;
        return (
          <View
            key={i}
            style={[styles.at, place(angle, radius, width, band), { backgroundColor: tints[Math.floor(i / BAND_PIECES) % 2], transform: [{ rotate: `${angle}rad` }] }]}
          />
        );
      })}
      {counts.slots.map((value, i) => {
        if (value === 0) return null;
        const box = value === 1 ? dot * 0.6 : dot;
        return (
          <View key={i} style={[styles.at, styles.center, place((i + 0.5) * step, radius, box), { borderRadius: box / 2, backgroundColor: theme.accent }]}>
            {value > 1 && <Text allowFontScaling={false} style={[styles.bold, { fontSize: dot * (value > 99 ? 0.42 : 0.6), color: theme.accentText }]}>{Math.min(value, 999)}</Text>}
          </View>
        );
      })}
      {Array.from({ length: 12 }, (_, month) => {
        const box = dot * 1.7;
        return (
          <View key={month} style={[styles.at, styles.center, place(((month + 0.5) * 2 * Math.PI) / 12, radius - band / 2 - box / 2, box)]}>
            <Text allowFontScaling={false} style={[styles.month, { color: theme.text }]}>{month + 1}</Text>
          </View>
        );
      })}
      {current !== undefined && (
        <View style={[styles.at, place((current + 0.5) * step, radius, dot * 1.2), { borderRadius: dot, borderWidth: 2, borderColor: theme.soon }]} />
      )}
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text allowFontScaling={false} style={[styles.year, { color: theme.text }]}>{i18n.year(year)}</Text>
        <Text allowFontScaling={false} style={[styles.total, { color: theme.secondary }]}>{i18n.s.entryCount(counts.total)}</Text>
      </View>
    </View>
  );
}

/** 月を行、日を列にした365日の濃淡。 */
function DayShades({ year, counts, today, width }: { year: number; counts: YearCounts; today: CivilDate; width: number }) {
  const theme = useTheme();
  const { s } = useSettings().i18n;
  const cell = (width - LABEL_WIDTH) / 31;
  const box = { width: cell - 1.5, height: cell - 1.5, margin: 0.75, borderRadius: 2 };
  return (
    <View style={{ width }}>
      {counts.days.map((days, month) => (
        <View key={month} style={styles.row}>
          <Text allowFontScaling={false} style={[styles.rowLabel, { color: theme.secondary }]}>{month + 1}</Text>
          {days.map((value, day) => {
            const isToday = year === today.year && month + 1 === today.month && day + 1 === today.day;
            return (
              <View key={day} style={[box, { backgroundColor: theme.separator }, isToday && { borderWidth: 1, borderColor: theme.soon }]}>
                {value > 0 && <View style={[styles.shade, { backgroundColor: theme.accent, opacity: levelOf(value) }]} />}
              </View>
            );
          })}
        </View>
      ))}
      <View style={styles.legend}>
        <Text style={[styles.legendText, { color: theme.secondary }]}>{s.fewer}</Text>
        {LEVELS.map((opacity) => <View key={opacity} style={[styles.sample, { backgroundColor: theme.accent, opacity }]} />)}
        <Text style={[styles.legendText, { color: theme.secondary }]}>{s.more}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 16 },
  card: { borderRadius: 14, padding: 12, alignItems: 'center' },
  at: { position: 'absolute' },
  center: { alignItems: 'center', justifyContent: 'center' },
  bold: { fontWeight: '700' },
  month: { fontSize: 14, fontWeight: '600' },
  year: { fontSize: 24, fontWeight: '700' },
  total: { fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowLabel: { width: LABEL_WIDTH, fontSize: 11 },
  shade: { flex: 1, borderRadius: 2 },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, paddingTop: 8 },
  legendText: { fontSize: 12 },
  sample: { width: 10, height: 10, borderRadius: 2 },
});
