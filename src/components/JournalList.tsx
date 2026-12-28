import type { GlucoseReading, JournalEntry } from '../types';
import type { JournalItem } from '../journalFilter';
import { formatEntryCount, formatEntryDate, mealTagsFirst } from '../format';
import { defaultTagIcon } from '../tagIcons';
import { TagGlyph } from './TagGlyph';
import { displayTag, readingTag, t } from '../i18n';

type Props = {
  groups: { date: string; items: JournalItem[] }[];
  filteredCount: number;
  totalEntries: number;
  chartSelection: string | null;
  chartSelectionLabel: string;
  onClearChartSelection: () => void;
  onDeleteAll: () => void;
  onOpenEntry: (entry: JournalEntry) => void;
  onOpenReading: (reading: GlucoseReading) => void;
  // "tags": entry cards show tags; "food": they show what was eaten.
  view: 'tags' | 'food';
  onViewChange: (view: 'tags' | 'food') => void;
  tagIcons: Record<string, string>;
};

// "Все записи": entries grouped by day.
export function JournalList({
  groups, filteredCount, totalEntries, chartSelection, chartSelectionLabel, onClearChartSelection, onDeleteAll, onOpenEntry, onOpenReading, view, onViewChange, tagIcons,
}: Props) {
  return (
    <div className="journal-results">
      {chartSelection && (
        <button type="button" className="chart-selection-chip" onClick={onClearChartSelection} aria-label={t('Снять отбор по графику')}>
          <span>{t('Записи за {when}', { when: chartSelectionLabel })}</span><span aria-hidden="true">×</span>
        </button>
      )}
      <div className="journal-results-heading">
        <div>
          <h2>{t('Все записи')}</h2>
          <span className="muted">{formatEntryCount(filteredCount)}</span>
        </div>
        <button
          className="delete-all-entries-button"
          disabled={totalEntries === 0}
          onClick={onDeleteAll}
        >
          {t('Удалить все')}
        </button>
      </div>
      <div className="journal-view-switch" role="group" aria-label={t('Вид списка')}>
        {(['tags', 'food'] as const).map((option) => (
          <button
            type="button"
            key={option}
            className={view === option ? 'active' : ''}
            aria-pressed={view === option}
            disabled={!!chartSelection}
            onClick={() => onViewChange(option)}
          >
            {option === 'tags' ? t('Теги') : t('Еда и сахар')}
          </button>
        ))}
      </div>

      {groups.length > 0 ? (
        groups.map((group) => (
          <section className="journal-day" key={group.date}>
            <h3>{formatEntryDate(group.date)}</h3>
            {group.items.map((item) => item.kind === 'glucose' ? (
              <div className="journal-glucose" key={`g-${item.reading.id}`} onClick={() => onOpenReading(item.reading)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpenReading(item.reading); }}>
                <span className="journal-time">{item.reading.time}</span>
                <span className="journal-glucose-value">{t('Сахар')} <strong>{item.reading.value}</strong> {t('мг/дл')}</span>
                {(item.reading.tags.length > 0 || item.reading.note) && (
                  <span className="journal-glucose-tags">{[item.reading.tags.map(readingTag).join(', '), item.reading.note].filter(Boolean).join(' · ')}</span>
                )}
              </div>
            ) : (
              <article className="journal-entry" key={item.entry.id} onClick={() => onOpenEntry(item.entry)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onOpenEntry(item.entry); }}>
                <span className="journal-time">{item.entry.time}</span>
                {view === 'food' ? (
                  <p className="journal-entry-food">{item.entry.food}</p>
                ) : (
                <div className="journal-entry-tags">
                  {mealTagsFirst(item.entry.tags).map((tag) => (
                    <span className="tag" key={tag}><TagGlyph name={tagIcons[tag] || defaultTagIcon(tag)} size={13} />{displayTag(tag)}</span>
                  ))}
                  {item.entry.activity.map((tag) => (
                    <span className="tag activity-tag" key={tag}><TagGlyph name={tagIcons[tag] || defaultTagIcon(tag)} size={13} />{displayTag(tag)}</span>
                  ))}
                </div>
                )}
                <span className="entry-arrow">›</span>
              </article>
            ))}
          </section>
        ))
      ) : (
        <div className="journal-empty">
          <p>{t('Записей не найдено')}</p>
          <span>{t('Попробуй изменить поиск или фильтры')}</span>
        </div>
      )}
    </div>
  );
}
