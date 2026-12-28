// Import of blood sugar readings from a CSV file exported by mySugr
// (Russian or English export). Used columns: date, time, tags, blood glucose
// and meal description (kept as the reading's note). Rows without a glucose
// value are skipped.
import type { GlucoseReading } from './types';
import { t } from './i18n';

// Splits CSV text into rows of cells; handles quotes, "" inside quotes and
// line breaks inside quoted cells.
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '');
  const firstLine = source.slice(0, source.search(/\r?\n|$/));
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { cell += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) { row.push(cell); cell = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += char;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''));
}

const MONTHS: [RegExp, number][] = [
  [/^(янв|jan)/, 1], [/^(фев|feb)/, 2], [/^(мар|mar)/, 3], [/^(апр|apr)/, 4], [/^(мая|май|may)/, 5], [/^(июн|jun)/, 6],
  [/^(июл|jul)/, 7], [/^(авг|aug)/, 8], [/^(сен|sep)/, 9], [/^(окт|oct)/, 10], [/^(ноя|nov)/, 11], [/^(дек|dec)/, 12],
];
const monthNumber = (word: string) => MONTHS.find(([pattern]) => pattern.test(word.toLowerCase()))?.[1];
const pad = (value: number) => String(value).padStart(2, '0');
const validDate = (year: number, month: number, day: number) =>
  year > 1900 && month >= 1 && month <= 12 && day >= 1 && day <= 31 ? `${year}-${pad(month)}-${pad(day)}` : null;

// "24 дек. 2026 г.", "Dec 24, 2026", "24 Dec 2026", "2026-12-24", "24.12.2026" -> "2026-12-24".
export function parseImportDate(text: string): string | null {
  const value = text.trim();
  let match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) return validDate(Number(match[1]), Number(match[2]), Number(match[3]));
  match = value.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (match) return validDate(Number(match[3]), Number(match[2]), Number(match[1]));
  match = value.match(/^(\d{1,2})\s+([^\s\d.,]+)\.?,?\s+(\d{4})/);
  if (match) {
    const month = monthNumber(match[2]);
    return month ? validDate(Number(match[3]), month, Number(match[1])) : null;
  }
  match = value.match(/^([^\s\d.,]+)\.?\s+(\d{1,2}),?\s+(\d{4})/);
  if (match) {
    const month = monthNumber(match[1]);
    return month ? validDate(Number(match[3]), month, Number(match[2])) : null;
  }
  return null;
}

// "10:42:01", "7:05", "10:42 PM" -> "10:42" / "22:42".
export function parseImportTime(text: string): string | null {
  const match = text.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?/);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === 'pm' && hours < 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;
  return hours < 24 && minutes < 60 ? `${pad(hours)}:${pad(minutes)}` : null;
}

export type GlucoseImportResult = {
  // Readings that are not in the diary yet.
  added: GlucoseReading[];
  // Readings found in the file (with a glucose value).
  found: number;
};

const readingKey = (reading: { date: string; time: string; value: number }) => `${reading.date}|${reading.time}|${reading.value}`;

// Reads a mySugr CSV export. Throws an Error with a message for the user when
// the file does not have the expected columns.
export function importGlucoseCsv(text: string, existing: GlucoseReading[]): GlucoseImportResult {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error(t('В файле нет строк с данными.'));
  const headers = rows[0].map((header) => header.trim().toLowerCase());
  const column = (test: (header: string) => boolean) => headers.findIndex(test);
  const dateColumn = column((header) => header === 'дата' || header === 'date');
  const timeColumn = column((header) => header === 'время' || header === 'time');
  const tagsColumn = column((header) => header === 'теги' || header === 'tags');
  // Russian export: "Измерение глюкозы крови (mg/dL)"; English: "Blood Sugar Measurement (mg/dL)".
  const glucoseColumn = column((header) => header.includes('глюкоз') || header.includes('glucose') || header.includes('blood sugar'));
  const noteColumn = column((header) => header === 'описание еды' || header.includes('meal description') || header === 'food description');
  if (dateColumn < 0 || timeColumn < 0 || glucoseColumn < 0) {
    throw new Error(t('Не удалось найти в файле колонки с датой, временем и глюкозой крови. Нужен файл CSV, выгруженный из mySugr.'));
  }
  // Values in mmol/L are converted to mg/dL.
  const inMmol = /mmol|ммоль/.test(headers[glucoseColumn]);

  const known = new Set(existing.map(readingKey));
  const base = Date.now() * 1000;
  const added: GlucoseReading[] = [];
  let found = 0;
  rows.slice(1).forEach((cells, index) => {
    const rawValue = Number((cells[glucoseColumn] ?? '').trim().replace(',', '.'));
    if (!(cells[glucoseColumn] ?? '').trim() || !Number.isFinite(rawValue) || rawValue <= 0) return;
    const date = parseImportDate(cells[dateColumn] ?? '');
    const time = parseImportTime(cells[timeColumn] ?? '');
    if (!date || !time) return;
    found += 1;
    const value = Math.round(inMmol ? rawValue * 18.016 : rawValue);
    const key = readingKey({ date, time, value });
    if (known.has(key)) return;
    known.add(key);
    added.push({
      id: base + index,
      date,
      time,
      value,
      tags: tagsColumn < 0 ? [] : (cells[tagsColumn] ?? '').split(',').map((tag) => tag.trim()).filter(Boolean),
      note: noteColumn < 0 ? '' : (cells[noteColumn] ?? '').trim(),
      source: 'mysugr',
    });
  });
  return { added, found };
}
