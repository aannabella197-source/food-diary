import { useState } from 'react';
import writeExcelFile from 'write-excel-file/browser';
import type { GlucoseReading, JournalEntry } from '../types';
import type { ExportSettings } from '../exportSettings';
import { displayTag, readingTag, isEnglish, moodLabel, t } from '../i18n';

type Props = {
  entries: JournalEntry[];
  glucoseReadings: GlucoseReading[];
  settings: ExportSettings;
};

export function ExportPage({ entries, glucoseReadings, settings }: Props) {
  const {
    exportFormat, setExportFormat, exportPeriod, setExportPeriod, exportFrom, setExportFrom, exportTo, setExportTo,
    includeTags, setIncludeTags, includeCarbs, setIncludeCarbs, includeHunger, setIncludeHunger, includeWeight, setIncludeWeight, includeGlucose, setIncludeGlucose,
  } = settings;
  const [kindsOpen, setKindsOpen] = useState(false);

  const exportDateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  // Whether a day falls into the chosen export period.
  const inPeriod = (date: string) => {
    if (exportPeriod === 'Текущий месяц') {
      const now = new Date();
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      return date >= monthStart && date <= exportDateKey(new Date());
    }
    if (exportPeriod === 'Последние 7 дней') {
      const end = new Date();
      end.setHours(0, 0, 0, 0);
      const start = new Date(end);
      start.setDate(start.getDate() - 6);
      return date >= exportDateKey(start) && date <= exportDateKey(end);
    }
    if (exportPeriod === 'Произвольный период') {
      if (exportFrom && date < exportFrom) return false;
      if (exportTo && date > exportTo) return false;
    }
    return true;
  };
  const byDateTime = (a: { date: string; time: string }, b: { date: string; time: string }) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
  const exportEntries = entries.filter((entry) => inPeriod(entry.date)).sort(byDateTime);
  const exportReadings = includeGlucose ? glucoseReadings.filter((reading) => inPeriod(reading.date)).sort(byDateTime) : [];
  const exportRowCount = exportEntries.length + exportReadings.length;

  // One table: meal entries and, when chosen, sugar readings as their own rows
  // (column "Тип"), in date and time order.
  const getExportRows = () => {
    // Sugar columns only when the period has readings: otherwise the table is as before.
    const withGlucose = exportReadings.length > 0;
    const headers = [t('Дата'), t('Время')];
    if (withGlucose) headers.push(t('Тип'));
    headers.push(t('Еда'));
    if (includeTags) headers.push(t('Теги еды'), t('Активность'));
    if (includeCarbs) headers.push(t('Углеводы (г)'), t('Комментарий'));
    if (includeHunger) headers.push(t('Уровень голода'), t('Настроение'));
    if (includeWeight) headers.push(t('Вес тела (кг)'));
    if (withGlucose) headers.push(t('Сахар (мг/дл)'), t('Теги замера'), t('Примечание к замеру'));
    const entryRow = (entry: JournalEntry) => {
      const row: (string | number)[] = [entry.date, entry.time];
      if (withGlucose) row.push(t('Приём пищи'));
      row.push(entry.food);
      if (includeTags) row.push(entry.tags.map(displayTag).join(', '), entry.activity.map(displayTag).join(', '));
      if (includeCarbs) row.push(entry.carbs ?? '', entry.comment || '');
      if (includeHunger) row.push(entry.hunger ?? '', entry.mood ? moodLabel(entry.mood) : '');
      if (includeWeight) row.push(entry.weight ?? '');
      if (withGlucose) row.push('', '', '');
      return row;
    };
    const readingRow = (reading: GlucoseReading) => {
      const foodColumns = headers.length - 4 - 3; // between "Тип" and the sugar columns
      return [reading.date, reading.time, t('Сахар'), ...Array<string>(foodColumns + 1).fill(''), reading.value, reading.tags.map(readingTag).join(', '), reading.note];
    };
    const items = [
      ...exportEntries.map((entry) => ({ date: entry.date, time: entry.time, order: 0, row: entryRow(entry) })),
      ...exportReadings.map((reading) => ({ date: reading.date, time: reading.time, order: 1, row: readingRow(reading) })),
    ].sort((a, b) => byDateTime(a, b) || a.order - b.order);
    return [headers, ...items.map((item) => item.row)];
  };

  const getExportFileDate = () => exportDateKey(new Date());

  const buildCsvBlob = () => {
    const english = isEnglish();
    const delimiter = english ? ',' : ';';
    const escapeCell = (value: string | number) => {
      // Russian Excel expects ";" between cells and a decimal comma, English Excel "," and a point.
      const cell = typeof value === 'number' && !english ? String(value).replace('.', ',') : String(value);
      return cell.includes(delimiter) || /["\r\n]/.test(cell) ? '"' + cell.replace(/"/g, '""') + '"' : cell;
    };
    const csv = getExportRows().map((row) => row.map(escapeCell).join(delimiter)).join('\r\n');
    return new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
  };

  const exportCsv = () => {
    if (exportRowCount === 0 || exportFormat !== 'CSV (.csv)') return;
    const blob = buildCsvBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'food-diary-export-' + getExportFileDate() + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const exportExcel = async () => {
    if (exportRowCount === 0 || exportFormat !== 'Excel (.xlsx)') return;
    const rows = getExportRows();
    try {
      await writeExcelFile(rows.map((row) => row.map((cell) => cell === '' ? null : cell)), {
        sheet: t('Дневник питания'),
        columns: rows[0].map((header) => ({ width: Math.max(14, Math.min(36, String(header).length + 4)) })),
      }).toFile('food-diary-export-' + getExportFileDate() + '.xlsx');
    } catch {
      window.alert(t('Не удалось создать файл Excel. Попробуй ещё раз или выбери формат CSV.'));
    }
  };

  // Sharing files through the Android share menu. Browsers decide which file
  // types may be shared, so support is checked for the chosen format.
  const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const exportFileName = 'food-diary-export-' + getExportFileDate() + (exportFormat === 'CSV (.csv)' ? '.csv' : '.xlsx');
  const exportFileType = exportFormat === 'CSV (.csv)' ? 'text/csv' : XLSX_TYPE;
  const canShareExport = (() => {
    // Chrome on Android reports .xlsx as shareable but then refuses to share it,
    // so sharing is offered for CSV only.
    if (exportFormat !== 'CSV (.csv)') return false;
    try {
      return typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [new File([''], exportFileName, { type: exportFileType })] });
    } catch {
      return false;
    }
  })();
  const shareExport = async () => {
    if (exportRowCount === 0 || exportFormat !== 'CSV (.csv)') return;
    const blob = buildCsvBlob();
    const file = new File([blob], exportFileName, { type: exportFileType });
    try {
      await navigator.share({ files: [file], title: t('Дневник питания') });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      window.alert(t('Не удалось открыть меню «Поделиться». Можно скачать файл кнопкой «Экспортировать».'));
    }
  };

  const dataKinds = [
    { label: t('Дата и время'), hint: t('Обязательно для каждой записи'), required: true },
    { label: t('Описание еды'), hint: t('Текст и порция'), required: true },
    { label: t('Теги и активность'), hint: t('Категории и выбранные отметки'), checked: includeTags, toggle: () => setIncludeTags(!includeTags) },
    { label: t('Углеводы и комментарии'), hint: t('Количество углеводов и заметки'), checked: includeCarbs, toggle: () => setIncludeCarbs(!includeCarbs) },
    { label: t('Голод и настроение'), hint: t('Дополнительные поля записи'), checked: includeHunger, toggle: () => setIncludeHunger(!includeHunger) },
    { label: t('Вес тела'), hint: t('Если он указан в записи'), checked: includeWeight, toggle: () => setIncludeWeight(!includeWeight) },
    { label: t('Замеры сахара'), hint: t('Отдельными строками в той же таблице'), checked: includeGlucose, toggle: () => setIncludeGlucose(!includeGlucose) },
  ];
  const chosenKinds = dataKinds.filter((kind) => kind.required || kind.checked).length;

  return (
    <section className="settings-page export-page">
      <div className="export-section export-row">
        <h2>{t('Формат файла')}</h2>
        <div className="export-segmented" role="group" aria-label={t('Формат файла')}>
          {(['Excel (.xlsx)', 'CSV (.csv)'] as const).map((format) => (
            <button key={format} className={exportFormat === format ? 'active' : ''} aria-pressed={exportFormat === format} onClick={() => setExportFormat(format)}>
              {format === 'CSV (.csv)' ? 'CSV' : 'Excel'}
            </button>
          ))}
        </div>
      </div>
      <div className="export-section">
        <div className="export-row">
          <h2>{t('Период')}</h2>
          <select className="export-select" value={exportPeriod} onChange={(event) => setExportPeriod(event.target.value)} aria-label={t('Период')}>
            {['Все записи', 'Текущий месяц', 'Последние 7 дней', 'Произвольный период'].map((item) => <option key={item} value={item}>{t(item)}</option>)}
          </select>
        </div>
        {exportPeriod === 'Произвольный период' && (
          <div className="date-range export-date-range">
            <label>{t('С даты')}<input type="date" value={exportFrom} onChange={(event) => setExportFrom(event.target.value)} /></label>
            <label>{t('По дату')}<input type="date" value={exportTo} onChange={(event) => setExportTo(event.target.value)} /></label>
          </div>
        )}
      </div>
      <div className="export-section">
        <div className="export-row">
          <h2>{t('Какие данные включить')}</h2>
          <button type="button" className="export-dropdown" aria-expanded={kindsOpen} onClick={() => setKindsOpen((open) => !open)}>
            <span>{t('Виды данных: {chosen}/{total}', { chosen: chosenKinds, total: dataKinds.length })}</span><span aria-hidden="true">{kindsOpen ? '⌃' : '⌄'}</span>
          </button>
        </div>
        {kindsOpen && (
          <div className="export-includes">
            {dataKinds.map((kind) => kind.required ? (
              <div className="export-included required" key={kind.label}><span className="export-check">✓</span><span><strong>{kind.label}</strong><small>{kind.hint}</small></span><em>{t('Обязательно')}</em></div>
            ) : (
              <button className="export-included" key={kind.label} onClick={kind.toggle}><span className={kind.checked ? 'export-check checked' : 'export-check'}>{kind.checked ? '✓' : ''}</span><span><strong>{kind.label}</strong><small>{kind.hint}</small></span></button>
            ))}
          </div>
        )}
      </div>
      <p className="export-summary">{t('Записей для экспорта:')} <strong>{exportEntries.length}</strong>{includeGlucose && <>{t(', замеров сахара:')} <strong>{exportReadings.length}</strong></>}</p>
      <div className={canShareExport ? 'export-buttons two' : 'export-buttons'}>
        <button className="export-button" onClick={exportFormat === 'CSV (.csv)' ? exportCsv : () => void exportExcel()} disabled={exportRowCount === 0}>{t('Экспортировать')}</button>
        {canShareExport && <button className="export-button secondary" onClick={() => void shareExport()} disabled={exportRowCount === 0}>{t('Поделиться')}</button>}
      </div>
      <p className="page-note">{exportRowCount === 0 ? t('За выбранный период записей нет.') : exportFormat === 'CSV (.csv)' ? t('Файл CSV сохранится на устройство. Его можно открыть в Excel. Для Google Таблиц на телефоне лучше выбрать формат Excel.') : t('Файл Excel сохранится на устройство. Его можно открыть в Excel или Google Таблицах. Поделиться (например, отправить в Google Диск) можно файлом CSV.')}</p>
    </section>
  );
}
