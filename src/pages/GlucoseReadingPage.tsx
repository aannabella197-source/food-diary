import { useState } from 'react';
import type { GlucoseReading } from '../types';
import { parseGlucose } from '../format';
import { readingTag, t } from '../i18n';
import { BackButton } from '../components/BackButton';

type Props = {
  reading: GlucoseReading;
  onBack: () => void;
  onSave: (reading: GlucoseReading) => void;
  onDelete: () => void;
};

// View and edit one blood sugar reading (entered in the editor or imported).
export function GlucoseReadingPage({ reading, onBack, onSave, onDelete }: Props) {
  const [value, setValue] = useState(String(reading.value));
  const [date, setDate] = useState(reading.date);
  const [time, setTime] = useState(reading.time);
  const [note, setNote] = useState(reading.note);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const parsed = parseGlucose(value);
  const invalid = parsed === null;
  const changed = !invalid && (parsed !== reading.value || date !== reading.date || time !== reading.time || note.trim() !== reading.note);

  return (
    <>
      <header className="editor-header">
        <BackButton onClick={onBack} />
        <h1>{t('Замер сахара')}</h1>
      </header>
      <main className="editor-main">
        <section className="editor-card">
          <div className="date-time-row">
            <label className="field-label">
              {t('Дата')}
              <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </label>
            <label className="field-label">
              {t('Время')}
              <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
            </label>
          </div>
        </section>

        <section className="editor-card editor-side-row">
          <div className="editor-section-title">{t('Сахар')}</div>
          <div className="field-with-unit">
            <input type="text" inputMode="numeric" aria-label={t('Уровень сахара, мг/дл')} value={value} onChange={(event) => setValue(event.target.value)} aria-invalid={invalid} />
            <span>{t('мг/дл')}</span>
          </div>
          {invalid && <p className="field-error">{t('Введи значение числом от 10 до 1500')}</p>}
        </section>

        <section className="editor-card">
          <label className="field-label">
            {t('Примечание')}
            <textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          {reading.tags.length > 0 && <p className="field-hint glucose-reading-tags">{t('Теги')}: {reading.tags.map(readingTag).join(', ')}</p>}
          {reading.source === 'mysugr' && <p className="field-hint">{t('Загружено из mySugr')}</p>}
        </section>

        <div className="entry-actions">
          <button className="save-button" disabled={!changed} onClick={() => parsed !== null && onSave({ ...reading, value: parsed, date, time, note: note.trim() })}>
            {t('Сохранить изменения')}
          </button>
          {!confirmDelete ? (
            <button className="delete-entry-button" onClick={() => setConfirmDelete(true)}>{t('Удалить замер')}</button>
          ) : (
            <div className="delete-entry-confirm">
              <p>{t('Удалить этот замер? Это действие нельзя отменить.')}</p>
              <div>
                <button className="delete-entry-button" onClick={onDelete}>{t('Удалить')}</button>
                <button className="cancel-delete-button" onClick={() => setConfirmDelete(false)}>{t('Отмена')}</button>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
