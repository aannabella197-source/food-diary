// Interface language. Texts are written in Russian in the code and wrapped
// in t(): in Russian t() returns the text as it is, in English it looks the
// text up in the EN dictionary (src/i18n/en.ts). Stored data (tag names,
// moods, periods) stays in Russian; only what is shown is translated.
import { EN } from './i18n/en';

export type Language = 'ru' | 'en';
export type LanguageSetting = Language | 'system';

let current: Language = 'ru';
let tagEnglishNames: Record<string, string> = {};

export const LANGUAGE_KEY = 'food-diary-language';

export const resolveLanguage = (setting: LanguageSetting): Language =>
  setting === 'system' ? (navigator.language?.toLowerCase().startsWith('ru') ? 'ru' : 'en') : setting;

// Called by App on every render, before the screens render.
export function setLanguage(language: Language, englishTagNames: Record<string, string>) {
  current = language;
  tagEnglishNames = englishTagNames;
}

export const getLanguage = () => current;
export const isEnglish = () => current === 'en';

// Locale for dates and numbers.
export const locale = () => (current === 'en' ? 'en-GB' : 'ru-RU');

// Text in the current language; {name} parts are filled from vars.
export function t(text: string, vars?: Record<string, string | number>) {
  let result = current === 'en' ? EN[text] ?? text : text;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) result = result.split(`{${name}}`).join(String(value));
  }
  return result;
}

// Word for a count: ru forms are [1, 2-4, 5+] ("запись", "записи", "записей"),
// en forms are [1, other] ("entry", "entries").
export function plural(count: number, ru: [string, string, string], en: [string, string]) {
  if (current === 'en') return count === 1 ? en[0] : en[1];
  const lastTwo = count % 100;
  const last = count % 10;
  if (lastTwo >= 11 && lastTwo <= 14) return ru[2];
  if (last === 1) return ru[0];
  if (last >= 2 && last <= 4) return ru[1];
  return ru[2];
}

// Standard tags, moods, mySugr tags and other stored Russian values.
const VALUE_NAMES: Record<string, string> = {
  // food tags
  'завтрак': 'Breakfast', 'обед': 'Lunch', 'ужин': 'Dinner', 'перекус': 'Snack', 'перекусы': 'Snacks',
  'фрукты': 'Fruit', 'десерт': 'Dessert', 'овощи': 'Vegetables', 'мучное': 'Bakery & pasta', 'крупы': 'Grains',
  'без глютена': 'Gluten-free', 'молочное': 'Dairy', 'мясное': 'Meat', 'рыба': 'Fish', 'ягоды': 'Berries',
  'орехи': 'Nuts', 'таблетки': 'Pills', 'вода': 'Water', 'безалкогольные напитки': 'Soft drinks', 'чай': 'Tea',
  'кофе': 'Coffee', 'смузи': 'Smoothie', 'алкогольные напитки': 'Alcoholic drinks', 'вишни': 'Cherries', 'полдник': 'Afternoon snack',
  // activity tags
  'прогулка': 'Walk', 'домашние дела': 'Housework', 'тренировка': 'Workout', 'отдых': 'Rest', 'работа': 'Work',
  // moods
  'отличное': 'Great', 'хорошее': 'Good', 'нейтральное': 'Neutral', 'грустное': 'Sad', 'плохое': 'Bad',
  // mySugr tags
  'натощак': 'Fasting', 'после еды': 'After meal', 'до еды': 'Before meal', 'усталость': 'Tired', 'в пути': 'On the go',
  'перед сном': 'Before bed', 'стресс': 'Stress', 'болезнь': 'Sick', 'спорт': 'Sport',
};

// Tag (or other stored value) as shown: in English the name typed by the user
// in the tag editor, else the standard translation, else the name itself.
export function displayTag(name: string) {
  if (current !== 'en') return name;
  return tagEnglishNames[name] || VALUE_NAMES[name.trim().toLocaleLowerCase('ru')] || name;
}

// Standard English name of a tag, if there is one (shown as a hint in the tag editor).
export const standardEnglishName = (name: string) => VALUE_NAMES[name.trim().toLocaleLowerCase('ru')] ?? '';

export const moodLabel = displayTag;

// mySugr tags from an English export, shown in Russian in the Russian interface.
const MYSUGR_RU: Record<string, string> = {
  'after meal': 'После еды', 'before meal': 'До еды', 'fasting': 'Натощак', 'bedtime': 'Перед сном', 'before bed': 'Перед сном',
  'breakfast': 'Завтрак', 'lunch': 'Обед', 'dinner': 'Ужин', 'snack': 'Перекус', 'tired': 'Усталость', 'on the way': 'В пути',
  'stress': 'Стресс', 'sick': 'Болезнь', 'sport': 'Спорт', 'hypo': 'Гипо', 'party': 'Вечеринка', 'cheat': 'Отступление от плана',
  'nervous': 'Волнение', 'alcohol': 'Алкоголь', 'period': 'Менструация',
};

// Tag of a blood sugar reading as shown, in the interface language.
export function readingTag(name: string) {
  if (current === 'en') return displayTag(name);
  return MYSUGR_RU[name.trim().toLowerCase()] || name;
}
