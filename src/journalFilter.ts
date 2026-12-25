import type { GlucoseReading, JournalEntry, JournalPeriod } from './types';
import { localDateKey } from './format';

export type JournalFilter = {
  searchText: string;
  journalPeriod: JournalPeriod;
  dateFrom: string;
  dateTo: string;
  // A day (YYYY-MM-DD) or month (YYYY-MM) picked on the chart.
  chartSelection: string | null;
  filterTags: string[];
};

// Whether a day matches the period filter and the day/month picked on the chart.
function matchesDate(date: string, filter: JournalFilter, today: Date) {
  const { journalPeriod, dateFrom, dateTo, chartSelection } = filter;
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (journalPeriod === 'Сегодня' && date !== localDateKey(today)) return false;
  if (journalPeriod === 'Вчера' && date !== localDateKey(yesterday)) return false;
  if (journalPeriod === 'Последние 7 дней' || journalPeriod === 'Последние 30 дней') {
    const days = journalPeriod === 'Последние 7 дней' ? 7 : 30;
    const startDate = new Date(today);
    startDate.setDate(startDate.getDate() - (days - 1));
    // Compared as YYYY-MM-DD strings, so today's entries are included.
    if (date < localDateKey(startDate) || date > localDateKey(today)) return false;
  }
  if (journalPeriod === 'Произвольный период') {
    if (dateFrom && date < dateFrom) return false;
    if (dateTo && date > dateTo) return false;
  }
  if (chartSelection && !date.startsWith(chartSelection)) return false;
  return true;
}

// Sugar readings for the list: only the date filters apply. They have no food
// text or tags, so they are hidden while searching or filtering by tags.
export function filterGlucoseReadings(readings: GlucoseReading[], filter: JournalFilter, today: Date) {
  if (filter.searchText.trim() || filter.filterTags.length > 0) return [];
  return readings.filter((reading) => matchesDate(reading.date, filter, today));
}

// Entries matching search, period, chart selection and tags, newest first.
export function filterJournalEntries(entries: JournalEntry[], filter: JournalFilter, today: Date) {
  const { searchText, filterTags } = filter;

  return entries
    .filter((entry) => {
      const query = searchText.trim().toLowerCase();

      const searchableText = [
        entry.food,
        entry.comment,
        ...entry.tags,
        ...entry.activity,
      ].join(' ').toLowerCase();

      if (query && !searchableText.includes(query)) {
        return false;
      }

      if (!matchesDate(entry.date, filter, today)) {
        return false;
      }

      if (filterTags.length > 0) {
        const allEntryTags = [...entry.tags, ...entry.activity];
        if (!filterTags.some((tag) => allEntryTags.includes(tag))) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => {
      const dateComparison = b.date.localeCompare(a.date);
      return dateComparison || b.time.localeCompare(a.time);
    });
}

export type JournalItem =
  | { kind: 'entry'; time: string; entry: JournalEntry }
  | { kind: 'glucose'; time: string; reading: GlucoseReading };

// Entries and sugar readings grouped by day, newest day first and, inside a
// day, latest first.
export function groupJournalByDate(entries: JournalEntry[], readings: GlucoseReading[]) {
  const items: (JournalItem & { date: string })[] = [
    ...entries.map((entry) => ({ kind: 'entry' as const, date: entry.date, time: entry.time, entry })),
    ...readings.map((reading) => ({ kind: 'glucose' as const, date: reading.date, time: reading.time, reading })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || (a.kind === 'entry' ? -1 : 1));
  return items.reduce<{ date: string; items: JournalItem[] }[]>((groups, item) => {
    const last = groups[groups.length - 1];
    if (last && last.date === item.date) last.items.push(item);
    else groups.push({ date: item.date, items: [item] });
    return groups;
  }, []);
}
