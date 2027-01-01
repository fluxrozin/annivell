import type { SortOrder } from '../../domain/people/index.ts';
import { DATE_RANGES } from '../../domain/range.ts';
import { useSettings } from '../../settings/SettingsProvider.tsx';
import { personName } from '../../ui/format.ts';
import { MenuButton } from '../../ui/MenuButton.tsx';
import type { AnniversaryFiltering } from './useAnniversaryFilter.ts';

/** タグや人物がこれより多ければ、右上のメニューで折りたたむ */
const MAX_OPEN_OPTIONS = 6;
/** 折りたたむと選んだものが見えなくなるので、見出しに書く。 */
const foldedTitle = (title: string, count: number, chosen: string | undefined) =>
  (count > MAX_OPEN_OPTIONS && chosen !== undefined ? `${title}: ${chosen}` : title);

/** 記念日の一覧の右上のメニュー。絞り込み、期間、並び順を選ぶ。Stack.Toolbar.View の中で使う。 */
export function AnniversaryListMenu({ filter }: { filter: AnniversaryFiltering }) {
  const { settings, update, i18n: { s } } = useSettings();
  const { anniversaryView: view, elapsedOrder, upcomingOrder, upcomingRange } = settings;
  const { filtering, favorite, tag, tags, person, people, setFilter } = filter;
  const personId = person?.id;
  const order = view === 'elapsed' ? elapsedOrder : upcomingOrder;
  const orders: readonly (readonly [SortOrder, string])[] = view === 'elapsed'
    ? [['desc', s.oldestDate], ['asc', s.newestDate]]
    : [['asc', s.soonestFirst], ['desc', s.latestFirst]];
  return (
    <MenuButton
      label={s.listOptions}
      filtering={filtering || (view === 'upcoming' && upcomingRange !== 'year')}
      sections={[
        {
          title: s.filter,
          options: [
            { key: 'all', label: s.showAll, selected: !filtering, onSelect: () => setFilter({}) },
            { key: 'favorite', label: s.favorite, selected: favorite, onSelect: () => setFilter({ favorite: !favorite, tag, personId }) },
          ],
        },
        // タグと人物は1つずつ選べ、もう一度選ぶと外れる。
        ...(tags.length > 0 ? [{
          title: foldedTitle(s.tags, tags.length, tag),
          folded: tags.length > MAX_OPEN_OPTIONS,
          options: tags.map((t) => ({
            key: t, label: t, selected: t === tag, onSelect: () => setFilter({ favorite, tag: t === tag ? undefined : t, personId }),
          })),
        }] : []),
        ...(people.length > 0 ? [{
          title: foldedTitle(s.person, people.length, person && personName(person, settings.preferNickname, s)),
          folded: people.length > MAX_OPEN_OPTIONS,
          options: people.map((p) => ({
            key: p.id, label: personName(p, settings.preferNickname, s), selected: p.id === personId,
            onSelect: () => setFilter({ favorite, tag, personId: p.id === personId ? undefined : p.id }),
          })),
        }] : []),
        ...(view === 'upcoming' ? [{
          title: s.period,
          options: DATE_RANGES.map((range) => ({
            key: range,
            label: range === 'year' ? s.allUpcoming : s.range[range],
            selected: range === upcomingRange,
            onSelect: () => update({ upcomingRange: range }),
          })),
        }] : []),
        {
          title: s.sortOrder,
          options: orders.map(([key, label]) => ({
            key,
            label,
            selected: key === order,
            onSelect: () => update(view === 'elapsed' ? { elapsedOrder: key } : { upcomingOrder: key }),
          })),
        },
      ]}
    />
  );
}
