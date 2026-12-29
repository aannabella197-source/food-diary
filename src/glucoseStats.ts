import type { GlucoseReading, JournalEntry } from './types';

// Blood sugar figures for the analytics page. Values only, no evaluations.

export const median = (values: number[]) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
};

const words = (reading: GlucoseReading) => [...reading.tags, reading.note].join(' ').toLowerCase();

// Kind of reading by its tags (mySugr, Russian or English) or note.
export function readingKind(reading: GlucoseReading): ReadingKind | null {
  const text = words(reading);
  if (text.includes('натощак') || text.includes('fasting')) return 'fasting';
  if (text.includes('после еды') || text.includes('after meal')) return 'after';
  if (text.includes('до еды') || text.includes('before meal')) return 'before';
  return null;
}

const timestamp = (date: string, time: string) => new Date(`${date}T${time}:00`).getTime();

// For every entry, the first reading 1 to 3 hours after it; medians per food tag.
export function glucoseAfterFoodTags(entries: JournalEntry[], readings: GlucoseReading[], tags: string[]) {
  const sorted = readings.map((reading) => ({ reading, at: timestamp(reading.date, reading.time) })).sort((a, b) => a.at - b.at);
  const valuesByTag = new Map<string, number[]>();
  for (const entry of entries) {
    const at = timestamp(entry.date, entry.time);
    const match = sorted.find((item) => item.at >= at + 60 * 60000 && item.at <= at + 180 * 60000);
    if (!match) continue;
    for (const tag of entry.tags) {
      if (!tags.includes(tag)) continue;
      valuesByTag.set(tag, [...(valuesByTag.get(tag) || []), match.reading.value]);
    }
  }
  return Array.from(valuesByTag, ([tag, values]) => ({ tag, count: values.length, median: median(values)! }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ru'));
}

// The user's own ranges (mg/dL) for fasting, before-meal and after-meal readings, kept on this device.
export const GLUCOSE_RANGE_KEY = 'food-diary-glucose-ranges';
export type ReadingKind = 'fasting' | 'before' | 'after';
export type GlucoseRange = { low: number | null; high: number | null };
export type GlucoseRanges = Record<ReadingKind, GlucoseRange>;
export const READING_KINDS: ReadingKind[] = ['fasting', 'before', 'after'];

export const rangeValue = (x: unknown) => typeof x === 'number' && x >= 10 && x <= 1500 ? Math.round(x) : null;

export function loadGlucoseRanges(): GlucoseRanges {
  const empty = (): GlucoseRange => ({ low: null, high: null });
  try {
    const value = JSON.parse(localStorage.getItem(GLUCOSE_RANGE_KEY) || 'null');
    const read = (kind: ReadingKind): GlucoseRange => {
      const range = value && typeof value === 'object' ? value[kind] : null;
      return range && typeof range === 'object' ? { low: rangeValue(range.low), high: rangeValue(range.high) } : empty();
    };
    return { fasting: read('fasting'), before: read('before'), after: read('after') };
  } catch {
    return { fasting: empty(), before: empty(), after: empty() };
  }
}
