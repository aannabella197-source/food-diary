// Shared data types of the food diary.

export type Period = 'Месяц' | 'Год';
export type Theme = 'light' | 'dark' | 'system';
export type JournalPeriod =
  | 'Все записи'
  | 'Сегодня'
  | 'Вчера'
  | 'Последние 7 дней'
  | 'Последние 30 дней'
  | 'Произвольный период';

export type JournalEntry = {
  id: number;
  date: string;
  time: string;
  food: string;
  tags: string[];
  activity: string[];
  carbs: number | null;
  comment: string;
  hunger?: number;
  mood?: string;
  // Body weight in kg, optional.
  weight?: number;
};

// A blood sugar measurement. Kept in a separate list from meal entries.
export type GlucoseReading = {
  id: number;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  value: number; // mg/dL
  tags: string[]; // e.g. "Натощак", "После еды" from mySugr
  note: string;
  // Set when the reading was entered in the editor of a meal entry.
  entryId?: number;
  source?: 'manual' | 'mysugr';
};
