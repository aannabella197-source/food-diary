
import { useEffect, useRef, useState } from 'react';
import './App.css';
import type { GlucoseReading, JournalEntry, JournalPeriod, Period, Theme } from './types';
import { applyIconUpdate } from './tagIcons';
import {
  damagedStorageKeys, defaultActivityTags, defaultFoodTags, isGlucoseList, isJournalEntryList, isStringArray, isTagIconMap, loadStored,
} from './storage';
import { AppearancePage } from './pages/AppearancePage';
import { AboutPage } from './pages/AboutPage';
import { BackupPage } from './pages/BackupPage';
import { ExportPage } from './pages/ExportPage';
import { useExportSettings } from './exportSettings';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { TagManagementPage } from './pages/TagManagementPage';
import { useTagManagementState } from './tagManagementState';
import { useAnalyticsSettings } from './analyticsSettings';
import { TopBar } from './components/TopBar';
import { BackupReminder } from './components/BackupReminder';
import { StorageWarning } from './components/StorageWarning';
import { DynamicsChart } from './components/DynamicsChart';
import { JournalFilters } from './components/JournalFilters';
import { JournalList } from './components/JournalList';
import { EntryDetailPage } from './pages/EntryDetailPage';
import { GlucoseReadingPage } from './pages/GlucoseReadingPage';
import { EntryEditorPage } from './pages/EntryEditorPage';
import { useEntryDraft } from './entryDraft';
import { useAndroidBack } from './useAndroidBack';
import { downloadBackup, parseBackup } from './backup';
import { filterGlucoseReadings, filterJournalEntries, groupJournalByDate } from './journalFilter';
import { buildChart, formatChartSelection } from './chartData';
import { formatWeight, monthStartKey, parseGlucose, parseWeight, todayKey } from './format';
import { LANGUAGE_KEY, resolveLanguage, setLanguage, t } from './i18n';
import type { LanguageSetting } from './i18n';

function App() {
  const [period, setPeriod] = useState<Period>('Месяц');
  const [chartOffset, setChartOffset] = useState(0);
  // A day (YYYY-MM-DD) or month (YYYY-MM) picked on the chart to narrow the list below.
  const [chartSelection, setChartSelection] = useState<string | null>(null);
  const toggleChartSelection = (key: string) => setChartSelection((current) => current === key ? null : key);
  // Analytics choices live here so they are kept while moving between screens.
  const analyticsSettings = useAnalyticsSettings();
  const chartScrollRef = useRef<HTMLDivElement>(null);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() => loadStored('food-diary-entries', [], isJournalEntryList));
  // Fields of the entry being added or edited.
  const draft = useEntryDraft();
  const {
    entryDate, setEntryDate, entryTime, setEntryTime, entryFood, setEntryFood, entryCarbs, setEntryCarbs, entryComment, setEntryComment, setShowAllFields, setShowAllFoodTags, setShowAllActivityTags, selectedTags, setSelectedTags, hunger, setHunger, mood, setMood, entryWeight, setEntryWeight, entryGlucose, setEntryGlucose, entryGlucoseTime, setEntryGlucoseTime, setEntryGlucoseNote, entryGlucoseNote,
  } = draft;
  const [settingsPage, setSettingsPage] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [aboutSections, setAboutSections] = useState({ storage: false, backup: false, export: false });
  const [foodTags, setFoodTags] = useState<string[]>(() => loadStored('food-diary-food-tags', defaultFoodTags, isStringArray));
  const [activityTags, setActivityTags] = useState<string[]>(() => loadStored('food-diary-activity-tags', defaultActivityTags, isStringArray));
  const [disabledFoodTags, setDisabledFoodTags] = useState<string[]>(() => loadStored('food-diary-disabled-food-tags', [], isStringArray));
  const [disabledActivityTags, setDisabledActivityTags] = useState<string[]>(() => loadStored('food-diary-disabled-activity-tags', [], isStringArray));
  const [tagIcons, setTagIcons] = useState<Record<string, string>>(() => applyIconUpdate(loadStored('food-diary-tag-icons', {}, isTagIconMap)));
  // Tag management screen state (kept while moving between screens).
  const tagUi = useTagManagementState();
  // Export choices live here so they are kept while moving between screens.
  const exportSettings = useExportSettings();
  const [backupInfo, setBackupInfo] = useState<{ createdAt: string; size: number } | null>(() =>
    loadStored('food-diary-last-backup', null, (value): value is { createdAt: string; size: number } | null =>
      value === null || (!!value && typeof value === 'object' &&
        typeof (value as { createdAt?: unknown }).createdAt === 'string' &&
        typeof (value as { size?: unknown }).size === 'number')));
  const [storageWarningVisible, setStorageWarningVisible] = useState(() =>
    ['food-diary-entries', 'food-diary-food-tags', 'food-diary-activity-tags', 'food-diary-disabled-food-tags', 'food-diary-disabled-activity-tags', 'food-diary-tag-icons']
      .some((key) => damagedStorageKeys.has(key)));

  useEffect(() => { localStorage.setItem('food-diary-entries', JSON.stringify(journalEntries)); }, [journalEntries]);
  // Blood sugar readings: entered in the editor or imported from mySugr.
  const [glucoseReadings, setGlucoseReadings] = useState<GlucoseReading[]>(() => loadStored('food-diary-glucose', [], isGlucoseList));
  useEffect(() => { localStorage.setItem('food-diary-glucose', JSON.stringify(glucoseReadings)); }, [glucoseReadings]);

  useEffect(() => {
    localStorage.setItem('food-diary-food-tags', JSON.stringify(foodTags));
    localStorage.setItem('food-diary-activity-tags', JSON.stringify(activityTags));
    localStorage.setItem('food-diary-disabled-food-tags', JSON.stringify(disabledFoodTags));
    localStorage.setItem('food-diary-disabled-activity-tags', JSON.stringify(disabledActivityTags));
    localStorage.setItem('food-diary-tag-icons', JSON.stringify(tagIcons));
  }, [foodTags, activityTags, disabledFoodTags, disabledActivityTags, tagIcons]);


  const restoreBackup = async (file: File) => {
    try {
      const { data, createdAt } = parseBackup(await file.text());

      if (!window.confirm(t('Восстановить данные из выбранной копии? Текущие записи, теги и настройки будут заменены данными из файла.'))) return;

      setJournalEntries(data.journalEntries);
      // Backups made before sugar readings existed have none: keep the current ones.
      if (data.glucoseReadings) setGlucoseReadings(data.glucoseReadings);
      setFoodTags(data.foodTags);
      setActivityTags(data.activityTags);
      setDisabledFoodTags(data.disabledFoodTags);
      setDisabledActivityTags(data.disabledActivityTags);
      setTagIcons(data.tagIcons);
      setTheme(data.theme);
      if (data.language) setLanguageSetting(data.language);
      if (data.tagEnglishNames) setTagEnglishNames(data.tagEnglishNames);
      setSelectedEntry(null);
      setEditingEntryId(null);
      setEditorOpen(false);
      setSelectedTags([]);
      const info = {
        createdAt: createdAt ?? new Date(file.lastModified).toISOString(),
        size: file.size,
      };
      setBackupInfo(info);
      localStorage.setItem('food-diary-last-backup', JSON.stringify(info));
      window.alert(t('Данные успешно восстановлены.'));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : t('Не удалось прочитать файл резервной копии.'));
    }
  };

  const BACKUP_REMINDER_DAYS = 7;
  const [backupReminderSnoozedUntil, setBackupReminderSnoozedUntil] = useState(() => {
    try {
      return Number(localStorage.getItem('food-diary-backup-reminder-snoozed-until')) || 0;
    } catch {
      return 0;
    }
  });
  const [reminderNow] = useState(() => Date.now());
  const daysSinceBackup = backupInfo ? Math.floor((reminderNow - new Date(backupInfo.createdAt).getTime()) / 86400000) : null;
  const backupReminderVisible = journalEntries.length > 0 &&
    (daysSinceBackup === null || daysSinceBackup >= BACKUP_REMINDER_DAYS) &&
    reminderNow >= backupReminderSnoozedUntil;
  const snoozeBackupReminder = () => {
    const until = reminderNow + 3 * 86400000;
    setBackupReminderSnoozedUntil(until);
    try {
      localStorage.setItem('food-diary-backup-reminder-snoozed-until', String(until));
    } catch {
      // not critical: the reminder simply shows again next time
    }
  };

  const createBackup = () => {
    const info = downloadBackup({ journalEntries, foodTags, activityTags, disabledFoodTags, disabledActivityTags, tagIcons, theme, glucoseReadings, language: languageSetting, tagEnglishNames });
    setBackupInfo(info);
    localStorage.setItem('food-diary-last-backup', JSON.stringify(info));
  };

  // Interface language ("ru", "en" or "system") and English names of tags.
  const [languageSetting, setLanguageSetting] = useState<LanguageSetting>(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_KEY);
      return saved === 'en' || saved === 'system' ? saved : 'ru';
    } catch {
      return 'ru';
    }
  });
  const [tagEnglishNames, setTagEnglishNames] = useState<Record<string, string>>(() => loadStored('food-diary-tag-english', {}, isTagIconMap));
  const language = resolveLanguage(languageSetting);
  // Set before the screens render, so t() and date formats use this language.
  setLanguage(language, tagEnglishNames);
  useEffect(() => {
    localStorage.setItem(LANGUAGE_KEY, languageSetting);
    document.documentElement.lang = language;
  }, [languageSetting, language]);
  useEffect(() => { localStorage.setItem('food-diary-tag-english', JSON.stringify(tagEnglishNames)); }, [tagEnglishNames]);

  const [theme, setTheme] = useState<Theme>(() => {
    const savedTheme = localStorage.getItem('food-diary-theme');
    return savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'system';
  });

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const isDark = theme === 'dark' || (theme === 'system' && media.matches);
      document.body.dataset.theme = isDark ? 'dark' : 'light';
    };

    applyTheme();
    localStorage.setItem('food-diary-theme', theme);

    if (theme === 'system') {
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
  }, [theme]);
  // The "Новая запись" shortcut (long press on the app icon) opens the app
  // with ?action=new: start straight in the editor of a new entry.
  const [editorOpen, setEditorOpen] = useState(() => new URLSearchParams(window.location.search).get('action') === 'new');
  const [selectedEntry, setSelectedEntry] = useState<JournalEntry | null>(null);
  // Blood sugar reading opened from the entry list.
  const [selectedReadingId, setSelectedReadingId] = useState<number | null>(null);
  // Entry list view: "tags" shows tags in entry cards, "food" shows what was eaten.
  const [listView, setListView] = useState<'tags' | 'food'>(() => {
    try {
      return localStorage.getItem('food-diary-list-view') === 'food' ? 'food' : 'tags';
    } catch {
      return 'tags';
    }
  });
  useEffect(() => { localStorage.setItem('food-diary-list-view', listView); }, [listView]);
  const selectedReading = selectedReadingId === null ? null : glucoseReadings.find((reading) => reading.id === selectedReadingId) ?? null;
  const [editingEntryId, setEditingEntryId] = useState<number | null>(null);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [journalPeriod, setJournalPeriod] =
    useState<JournalPeriod>('Все записи');
  const [filterTags, setFilterTags] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState(monthStartKey);
  const [dateTo, setDateTo] = useState(todayKey);

  const toggleTag = (tag: string) => {
    setSelectedTags((current) =>
      current.includes(tag)
        ? current.filter((item) => item !== tag)
        : [...current, tag]
    );
  };

  const toggleFilterTag = (tag: string) => {
    setFilterTags((current) =>
      current.includes(tag)
        ? current.filter((item) => item !== tag)
        : [...current, tag]
    );
  };

  const resetFilters = () => {
    setSearchText('');
    setJournalPeriod('Все записи');
    setFilterTags([]);
    setDateFrom(monthStartKey());
    setDateTo(todayKey());
  };

  const openEditor = () => {
    setEditingEntryId(null);
    setConfirmDeleteEntry(false);
    const now = new Date();
    setEntryDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);
    setEntryTime(now.toTimeString().slice(0, 5));
    setEntryFood(''); setEntryCarbs(''); setEntryComment('');
    setSelectedTags([]);
    setShowAllFields(false);
    setShowAllFoodTags(false);
    setShowAllActivityTags(false);
    setHunger(undefined);
    setMood('');
    setEntryWeight('');
    setEntryGlucose('');
    setEntryGlucoseTime(now.toTimeString().slice(0, 5));
    setEntryGlucoseNote('');
    setEditorOpen(true);
  };

  const startEditingEntry = (entry: JournalEntry) => {
    setEditingEntryId(entry.id);
    setEntryDate(entry.date);
    setEntryTime(entry.time);
    setEntryFood(entry.food);
    setEntryCarbs(entry.carbs === null ? '' : String(entry.carbs));
    setEntryComment(entry.comment || '');
    setSelectedTags([...entry.tags, ...entry.activity]);
    setShowAllFields(false);
    setShowAllFoodTags(true);
    setShowAllActivityTags(true);
    setHunger(entry.hunger);
    setMood(entry.mood ?? '');
    setEntryWeight(entry.weight === undefined ? '' : formatWeight(entry.weight));
    const linkedReading = glucoseReadings.find((reading) => reading.entryId === entry.id);
    setEntryGlucose(linkedReading ? String(linkedReading.value) : '');
    setEntryGlucoseTime(linkedReading ? linkedReading.time : entry.time);
    setEntryGlucoseNote(linkedReading ? linkedReading.note : '');
    setConfirmDeleteEntry(false);
    setSelectedEntry(null);
    setEditorOpen(true);
  };

  const cancelEntryEditor = () => {
    setEditorOpen(false);
    if (editingEntryId !== null) {
      const original = journalEntries.find((entry) => entry.id === editingEntryId) || null;
      setSelectedEntry(original);
    }
    setEditingEntryId(null);
  };

  const saveEntry = () => {
    const weight = parseWeight(entryWeight);
    if (entryWeight.trim() && weight === null) return;
    const glucose = parseGlucose(entryGlucose);
    if (entryGlucose.trim() && glucose === null) return;
    if (!entryFood.trim()) {
      // A new entry with only blood sugar: saved as a reading of its own, without a meal entry.
      if (editingEntryId !== null || glucose === null) return;
      setGlucoseReadings((current) => [...current, {
        id: Date.now(), date: entryDate, time: entryGlucoseTime || entryTime, value: glucose, tags: [], note: entryGlucoseNote.trim(), source: 'manual',
      }]);
      setEditorOpen(false);
      return;
    }
    const nextEntry: JournalEntry = {
      id: editingEntryId ?? Date.now(), date: entryDate, time: entryTime, food: entryFood.trim(),
      tags: selectedTags.filter((tag) => foodTags.includes(tag)),
      activity: selectedTags.filter((tag) => activityTags.includes(tag)),
      carbs: entryCarbs.trim() ? Number(entryCarbs) : null,
      comment: entryComment.trim(),
      hunger,
      mood,
      ...(weight !== null ? { weight } : {}),
    };
    if (editingEntryId !== null) {
      setJournalEntries((current) => current.map((entry) => entry.id === editingEntryId ? nextEntry : entry));
      setSelectedEntry(nextEntry);
    } else {
      setJournalEntries((current) => [...current, nextEntry]);
    }
    // The sugar reading entered with this entry: added, changed or removed.
    setGlucoseReadings((current) => {
      const others = current.filter((reading) => reading.entryId !== nextEntry.id);
      if (glucose === null) return others;
      const existing = current.find((reading) => reading.entryId === nextEntry.id);
      return [...others, {
        id: existing?.id ?? Date.now() + 1, date: entryDate, time: entryGlucoseTime || entryTime, value: glucose,
        tags: existing?.tags ?? [], note: entryGlucoseNote.trim(), entryId: nextEntry.id, source: 'manual',
      }];
    });
    setEditingEntryId(null);
    setEditorOpen(false);
  };

  // Disabled tags are not offered for new choices, but an entry being edited
  // keeps showing the disabled tags it already had.
  const editingOriginalEntry = editingEntryId !== null ? journalEntries.find((entry) => entry.id === editingEntryId) : undefined;
  const editorFoodTags = foodTags.filter((tag) => !disabledFoodTags.includes(tag) || !!editingOriginalEntry?.tags.includes(tag));
  const editorActivityTags = activityTags.filter((tag) => !disabledActivityTags.includes(tag) || !!editingOriginalEntry?.activity.includes(tag));

  const deleteSelectedEntry = () => {
    if (!selectedEntry) return;
    setJournalEntries((current) => current.filter((entry) => entry.id !== selectedEntry.id));
    setGlucoseReadings((current) => current.filter((reading) => reading.entryId !== selectedEntry.id));
    setSelectedEntry(null);
    setConfirmDeleteEntry(false);
  };

  const fallbackBack = () => {
    if (moreMenuOpen) {
      setMoreMenuOpen(false);
    } else if (selectedReading) {
      setSelectedReadingId(null);
    } else if (selectedEntry) {
      setSelectedEntry(null);
      setConfirmDeleteEntry(false);
    } else if (editorOpen) {
      cancelEntryEditor();
    } else if (settingsPage) {
      setSettingsPage(null);
    }
  };

  const currentScreenKey = moreMenuOpen
    ? `menu-${settingsPage ?? 'main'}`
    : selectedReading
      ? `glucose-${selectedReading.id}`
      : selectedEntry
      ? `entry-${selectedEntry.id}`
      : editorOpen
        ? `editor-${editingEntryId ?? 'new'}`
        : settingsPage
          ? `settings-${settingsPage}`
          : 'main';
  // How many Back presses this screen is away from the main screen.
  // The browser history always holds exactly that many app entries above
  // the main one, so the Android Back button never has "empty" presses.
  const screenUnderMenuDepth = settingsPage ? 1 : 0;
  const currentScreenDepth = moreMenuOpen
    ? screenUnderMenuDepth + 1
    : selectedReading || selectedEntry
      ? 1
      : editorOpen
        ? (editingEntryId !== null ? 2 : 1)
        : screenUnderMenuDepth;
  // Remove ?action=new from the address before the Back-button history is set
  // up, so no history entry keeps it and a reload shows the diary.
  useEffect(() => {
    if (window.location.search) window.history.replaceState(window.history.state, '', window.location.pathname);
  }, []);
  const handleInAppBack = useAndroidBack(currentScreenKey, currentScreenDepth, fallbackBack);


  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const filteredEntries = filterJournalEntries(journalEntries, { searchText, journalPeriod, dateFrom, dateTo, chartSelection, filterTags }, today);
  const shownReadings = filterGlucoseReadings(glucoseReadings, { searchText, journalPeriod, dateFrom, dateTo, chartSelection, filterTags }, today);
  const journalGroups = groupJournalByDate(filteredEntries, shownReadings);
  const { minChartOffset, safeChartOffset, chartData, chartTotal, chartTitle } = buildChart(journalEntries, period, chartOffset, today);

  const chartVisible = !selectedReading && !selectedEntry && !editorOpen && !settingsPage;
  const todayDayOfMonth = today.getDate();
  useEffect(() => {
    // Runs again whenever the chart reappears, so today's date is near the left edge.
    if (!chartVisible || period !== 'Месяц') return;
    const scrollToToday = () => {
      const chart = chartScrollRef.current;
      if (!chart) return;
      const dayWidth = 36;
      // Instant, not smooth: on phones a smooth scroll can be interrupted
      // while the screen is still being laid out after returning to it.
      // Current month: today near the left edge; past months: from day 1.
      const targetDay = safeChartOffset === 0 ? todayDayOfMonth : 1;
      chart.scrollTo({ left: Math.max(0, (targetDay - 1) * dayWidth), behavior: 'instant' });
    };
    scrollToToday();
    const frame = window.requestAnimationFrame(scrollToToday);
    const timer = window.setTimeout(scrollToToday, 200);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [period, chartVisible, todayDayOfMonth, safeChartOffset]);

  const chartSelectionLabel = formatChartSelection(chartSelection, today);

  return (
    <div className="app">
      {selectedReading ? (
        <GlucoseReadingPage
          key={selectedReading.id}
          reading={selectedReading}
          onBack={handleInAppBack}
          onSave={(updated) => {
            setGlucoseReadings((current) => current.map((reading) => reading.id === updated.id ? updated : reading));
            setSelectedReadingId(null);
          }}
          onDelete={() => {
            setGlucoseReadings((current) => current.filter((reading) => reading.id !== selectedReading.id));
            setSelectedReadingId(null);
          }}
        />
      ) : selectedEntry ? (
        <EntryDetailPage
          entry={selectedEntry}
          glucose={glucoseReadings.find((reading) => reading.entryId === selectedEntry.id)}
          tagIcons={tagIcons}
          confirmDelete={confirmDeleteEntry}
          setConfirmDelete={setConfirmDeleteEntry}
          onBack={handleInAppBack}
          onEdit={() => startEditingEntry(selectedEntry)}
          onDelete={deleteSelectedEntry}
        />
      ) : editorOpen ? (
        <EntryEditorPage
          draft={draft}
          isEditing={editingEntryId !== null}
          foodTags={editorFoodTags}
          activityTags={editorActivityTags}
          tagIcons={tagIcons}
          onToggleTag={toggleTag}
          onBack={handleInAppBack}
          onSave={saveEntry}
        />
      ) : (
        <>
          <TopBar
            settingsPage={settingsPage}
            menuOpen={moreMenuOpen}
            onBack={handleInAppBack}
            onToggleMenu={() => setMoreMenuOpen((open) => !open)}
            onOpenPage={(page) => {
              setSettingsPage(page);
              setMoreMenuOpen(false);
            }}
          />

          <main>
            {settingsPage === 'Аналитика' && (
              <AnalyticsPage entries={journalEntries} glucoseReadings={glucoseReadings} foodTags={foodTags} disabledFoodTags={disabledFoodTags} activityTags={activityTags} disabledActivityTags={disabledActivityTags} tagIcons={tagIcons} settings={analyticsSettings} />
            )}

            {settingsPage === 'Оформление' && <AppearancePage theme={theme} onChange={setTheme} language={languageSetting} onLanguageChange={setLanguageSetting} />}

            {settingsPage === 'Управление тегами' && (
              <TagManagementPage
                ui={tagUi}
                journalEntries={journalEntries} setJournalEntries={setJournalEntries}
                foodTags={foodTags} setFoodTags={setFoodTags} activityTags={activityTags} setActivityTags={setActivityTags}
                disabledFoodTags={disabledFoodTags} setDisabledFoodTags={setDisabledFoodTags}
                disabledActivityTags={disabledActivityTags} setDisabledActivityTags={setDisabledActivityTags}
                tagIcons={tagIcons} setTagIcons={setTagIcons} setFilterTags={setFilterTags}
                tagEnglishNames={tagEnglishNames} setTagEnglishNames={setTagEnglishNames}
              />
            )}

            {settingsPage === 'Экспорт данных' && <ExportPage entries={journalEntries} glucoseReadings={glucoseReadings} settings={exportSettings} />}

            {settingsPage === 'О приложении' && (
              <AboutPage sections={aboutSections} onToggle={(section) => setAboutSections((current) => ({ ...current, [section]: !current[section] }))} />
            )}

            {settingsPage === 'Резервное копирование' && (
              <BackupPage backupInfo={backupInfo} onCreate={createBackup} onRestore={(file) => void restoreBackup(file)} glucoseReadings={glucoseReadings} onImportGlucose={(added) => setGlucoseReadings((current) => [...current, ...added])} />
            )}

            {settingsPage && settingsPage !== 'Аналитика' && settingsPage !== 'Оформление' && settingsPage !== 'Управление тегами' && settingsPage !== 'Экспорт данных' && settingsPage !== 'Резервное копирование' && settingsPage !== 'О приложении' && (
              <section className="settings-page">
                <p className="muted">{t('Раздел настроек')}</p>
                <h2>{settingsPage}</h2>
                <p className="settings-placeholder">{t('Этот экран открыт. Его содержимое и функции добавим на следующем этапе.')}</p>
              </section>
            )}

            {!settingsPage && (
              <>
                {backupReminderVisible && <BackupReminder daysSinceBackup={daysSinceBackup} onCreate={createBackup} onSnooze={snoozeBackupReminder} />}
                {storageWarningVisible && <StorageWarning onClose={() => setStorageWarningVisible(false)} />}
                <DynamicsChart
                  period={period}
                  onPeriodChange={(item) => { setPeriod(item); setChartOffset(0); setChartSelection(null); }}
                  safeChartOffset={safeChartOffset}
                  minChartOffset={minChartOffset}
                  onOffsetChange={setChartOffset}
                  chartTitle={chartTitle}
                  chartTotal={chartTotal}
                  chartData={chartData}
                  scrollRef={chartScrollRef}
                  chartSelection={chartSelection}
                  onToggleSelection={toggleChartSelection}
                />

                <JournalFilters
                  searchText={searchText} setSearchText={setSearchText}
                  filtersOpen={filtersOpen} setFiltersOpen={setFiltersOpen}
                  journalPeriod={journalPeriod} setJournalPeriod={setJournalPeriod}
                  dateFrom={dateFrom} setDateFrom={setDateFrom} dateTo={dateTo} setDateTo={setDateTo}
                  filterTags={filterTags} toggleFilterTag={toggleFilterTag} resetFilters={resetFilters}
                  foodTags={foodTags} disabledFoodTags={disabledFoodTags}
                  activityTags={activityTags} disabledActivityTags={disabledActivityTags}
                  tagIcons={tagIcons}
                />

                <JournalList
                  groups={journalGroups}
                  filteredCount={filteredEntries.length}
                  totalEntries={journalEntries.length}
                  chartSelection={chartSelection}
                  chartSelectionLabel={chartSelectionLabel}
                  onClearChartSelection={() => setChartSelection(null)}
                  onDeleteAll={() => {
                    if (!window.confirm(t('Удалить все записи дневника ({count})? Это действие нельзя отменить. Если понадобится, предварительно создай резервную копию.', { count: journalEntries.length }))) return;
                    setJournalEntries([]);
                    // Readings entered with entries go too; imported readings stay.
                    setGlucoseReadings((current) => current.filter((reading) => reading.entryId === undefined));
                    setSelectedEntry(null);
                    setEditingEntryId(null);
                  }}
                  onOpenEntry={setSelectedEntry}
                  onOpenReading={(reading) => setSelectedReadingId(reading.id)}
                  view={chartSelection ? 'food' : listView}
                  onViewChange={setListView}
                  tagIcons={tagIcons}
                />
              </>
            )}

          </main>

          {!settingsPage && <button className="add-button" aria-label={t('Добавить запись')} onClick={openEditor}>+</button>}


        </>
      )}
    </div>
  );
}

export default App;
