import { useRef, useState } from 'react';
import type { GlucoseReading } from '../types';
import { importGlucoseCsv } from '../glucoseImport';
import { locale, t } from '../i18n';

export type BackupInfo = { createdAt: string; size: number };

type Props = {
  backupInfo: BackupInfo | null;
  onCreate: () => void;
  onRestore: (file: File) => void;
  glucoseReadings: GlucoseReading[];
  onImportGlucose: (added: GlucoseReading[]) => void;
};

export function BackupPage({ backupInfo, onCreate, onRestore, glucoseReadings, onImportGlucose }: Props) {
  const restoreFileInput = useRef<HTMLInputElement>(null);
  const glucoseFileInput = useRef<HTMLInputElement>(null);
  const importGlucose = async (file: File) => {
    try {
      const { added, found } = importGlucoseCsv(await file.text(), glucoseReadings);
      if (found === 0) {
        window.alert(t('В файле не найдено замеров глюкозы.'));
        return;
      }
      if (added.length === 0) {
        window.alert(t('В файле замеров: {found}. Все они уже есть в дневнике.', { found }));
        return;
      }
      if (!window.confirm(t('В файле замеров: {found}, из них новых: {added}. Добавить новые замеры в дневник?', { found, added: added.length }))) return;
      onImportGlucose(added);
      window.alert(t('Добавлено замеров: {count}.', { count: added.length }));
    } catch (error) {
      window.alert(error instanceof Error ? error.message : t('Не удалось прочитать файл.'));
    }
  };
  const [open, setOpen] = useState({ contents: false, location: false });
  const toggle = (section: keyof typeof open) => setOpen((current) => ({ ...current, [section]: !current[section] }));

  return (
    <section className="settings-page backup-page">
      <p className="page-intro">{t('Резервная копия — это файл со всеми записями и настройками дневника. По нему можно восстановить данные, например на новом телефоне.')}</p>

      <div className="backup-card">
        <div className="backup-status">
          <div className="backup-status-icon" aria-hidden="true">☁</div>
          <div>
            <h2>{backupInfo ? t('Последняя копия') : t('Копий пока нет')}</h2>
            <p>{backupInfo
              ? `${new Date(backupInfo.createdAt).toLocaleString(locale())} · ${(backupInfo.size / 1024).toFixed(1)} ${t('КБ')}`
              : t('После создания копии здесь появятся дата, время и размер файла.')}</p>
          </div>
        </div>
        <div className="backup-buttons">
          <button className="backup-button" onClick={onCreate}>{t('Создать копию')}</button>
          <button className="backup-button secondary" onClick={() => restoreFileInput.current?.click()}>{t('Восстановить')}</button>
        </div>
        <input
          ref={restoreFileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onRestore(file);
            event.target.value = '';
          }}
        />
      </div>

      <div className="backup-card">
        <div>
          <h2 className="backup-card-title">{t('Импорт замеров сахара')}</h2>
          <p className="backup-card-text">{t('Из приложения mySugr: выгрузи данные в CSV и выбери файл. Берутся дата, время, теги, глюкоза крови (мг/дл) и описание еды как примечание. Уже загруженные замеры не повторяются.')}</p>
          <p className="backup-card-text">{t('Замеров в дневнике: {count}', { count: glucoseReadings.length })}</p>
        </div>
        <button className="backup-button secondary" onClick={() => glucoseFileInput.current?.click()}>{t('Выбрать файл CSV')}</button>
        <input
          ref={glucoseFileInput}
          type="file"
          accept=".csv,text/csv,text/comma-separated-values"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void importGlucose(file);
            event.target.value = '';
          }}
        />
      </div>

      <div className="backup-section">
        <button type="button" className="section-toggle" aria-expanded={open.contents} onClick={() => toggle('contents')}>
          <span>{t('Что входит в копию')}</span><span className="section-toggle-chevron" aria-hidden="true">{open.contents ? '⌃' : '⌄'}</span>
        </button>
        {open.contents && (
          <ul className="backup-includes">
            <li>{t('Все записи дневника: еда, дата и время, теги и дополнительные поля')}</li>
            <li>{t('Теги, их иконки и настройки')}</li>
            <li>{t('Замеры сахара')}</li>
            <li>{t('Тема оформления')}</li>
          </ul>
        )}
      </div>

      <div className="backup-section">
        <button type="button" className="section-toggle" aria-expanded={open.location} onClick={() => toggle('location')}>
          <span>{t('Где найти копию на телефоне')}</span><span className="section-toggle-chevron" aria-hidden="true">{open.location ? '⌃' : '⌄'}</span>
        </button>
        {open.location && (
          <div className="backup-section-content">
            <p>{t('Копия скачивается в Chrome. Обычно она лежит в приложении «Файлы» → «Загрузки» или в Chrome → меню ⋮ → «Скачанные файлы».')}</p>
            <p>{t('Чтобы копия не потерялась вместе с телефоном, файл можно вручную загрузить на облачный диск.')}</p>
            <p>{t('Для восстановления нажми «Восстановить» и выбери файл, название которого начинается с')} <b>food-diary-backup-</b>.</p>
          </div>
        )}
      </div>

      <p className="page-note">{t('Восстановление заменяет текущие записи и настройки. Автоматической синхронизации между устройствами нет.')}</p>
    </section>
  );
}
