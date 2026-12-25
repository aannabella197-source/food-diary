import type { GlucoseReading, JournalEntry } from '../types';
import { formatEntryDate, formatWeight, mealTagsFirst } from '../format';
import { defaultTagIcon } from '../tagIcons';
import { TagGlyph } from '../components/TagGlyph';
import { BackButton } from '../components/BackButton';
import { displayTag, moodLabel, t } from '../i18n';

type Props = {
  entry: JournalEntry;
  glucose?: GlucoseReading;
  tagIcons: Record<string, string>;
  confirmDelete: boolean;
  setConfirmDelete: (value: boolean) => void;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export function EntryDetailPage({ entry, glucose, tagIcons, confirmDelete, setConfirmDelete, onBack, onEdit, onDelete }: Props) {
  return (
    <>
      <header className="editor-header">
        <BackButton onClick={onBack} />
        <h1>{t('Запись')}</h1>
      </header>
      <main className="editor-main">
        <section className="editor-card entry-detail-card">
          <p className="muted entry-detail-date">{formatEntryDate(entry.date)} · {entry.time}</p>
          <div className="entry-detail-row">
            <h2>{t('Еда')}</h2>
            <p>{entry.food}</p>
          </div>
          {entry.tags.length > 0 && (
            <div className="entry-detail-row">
              <h2>{t('Тип еды')}</h2>
              <div className="journal-entry-tags">{mealTagsFirst(entry.tags).map((tag) => <span className="tag" key={tag}><TagGlyph name={tagIcons[tag] || defaultTagIcon(tag)} size={13} />{displayTag(tag)}</span>)}</div>
            </div>
          )}
          {entry.carbs !== null && (
            <div className="entry-detail-row">
              <h2>{t('Углеводы')}</h2>
              <p>{entry.carbs} {t('г')}</p>
            </div>
          )}
          {entry.activity.length > 0 && (
            <div className="entry-detail-row">
              <h2>{t('Активность')}</h2>
              <div className="journal-entry-tags">{entry.activity.map((tag) => <span className="tag activity-tag" key={tag}><TagGlyph name={tagIcons[tag] || defaultTagIcon(tag)} size={13} />{displayTag(tag)}</span>)}</div>
            </div>
          )}
          {entry.comment && (
            <div className="entry-detail-row">
              <h2>{t('Комментарий')}</h2>
              <p>{entry.comment}</p>
            </div>
          )}
          {entry.hunger !== undefined && (
            <div className="entry-detail-row">
              <h2>{t('Уровень голода')}</h2>
              <p>{t('{value} из 5', { value: entry.hunger })}</p>
            </div>
          )}
          {entry.mood && (
            <div className="entry-detail-row">
              <h2>{t('Настроение')}</h2>
              <p>{moodLabel(entry.mood)}</p>
            </div>
          )}
          {glucose && (
            <div className="entry-detail-row">
              <h2>{t('Сахар')}</h2>
              <p>{glucose.value} {t('мг/дл')} · {glucose.time}</p>
            </div>
          )}
          {entry.weight !== undefined && (
            <div className="entry-detail-row">
              <h2>{t('Вес тела')}</h2>
              <p>{formatWeight(entry.weight)} {t('кг')}</p>
            </div>
          )}
        </section>
        <div className="entry-actions">
          <button className="save-button" onClick={() => onEdit()}>{t('Изменить запись')}</button>
          {!confirmDelete ? (
            <button className="delete-entry-button" onClick={() => setConfirmDelete(true)}>{t('Удалить запись')}</button>
          ) : (
            <div className="delete-entry-confirm">
              <p>{t('Удалить эту запись? Это действие нельзя отменить.')}</p>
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
