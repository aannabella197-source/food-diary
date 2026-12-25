import { Fragment, useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { GripVertical } from 'lucide-react';
import type { JournalEntry } from '../types';
import type { TagManagementState } from '../tagManagementState';
import { defaultTagIcon, tagIconOptions } from '../tagIcons';
import { TagGlyph } from '../components/TagGlyph';
import { displayTag, standardEnglishName, t } from '../i18n';

type Setter<T> = Dispatch<SetStateAction<T>>;

type Props = {
  ui: TagManagementState;
  journalEntries: JournalEntry[];
  setJournalEntries: Setter<JournalEntry[]>;
  foodTags: string[];
  setFoodTags: Setter<string[]>;
  activityTags: string[];
  setActivityTags: Setter<string[]>;
  disabledFoodTags: string[];
  setDisabledFoodTags: Setter<string[]>;
  disabledActivityTags: string[];
  setDisabledActivityTags: Setter<string[]>;
  tagIcons: Record<string, string>;
  setTagIcons: Setter<Record<string, string>>;
  setFilterTags: Setter<string[]>;
  tagEnglishNames: Record<string, string>;
  setTagEnglishNames: Setter<Record<string, string>>;
};

export function TagManagementPage({
  ui, journalEntries, setJournalEntries, foodTags, setFoodTags, activityTags, setActivityTags,
  disabledFoodTags, setDisabledFoodTags, disabledActivityTags, setDisabledActivityTags, tagIcons, setTagIcons, setFilterTags,
  tagEnglishNames, setTagEnglishNames,
}: Props) {
  const {
    tagCategory, setTagCategory, tagEditorOpen, setTagEditorOpen, editingTag, setEditingTag, tagDraft, setTagDraft, tagIcon, setTagIcon, deleteTag, setDeleteTag, tagHintOpen, setTagHintOpen, orphanTagsOpen, setOrphanTagsOpen, replacingOrphan, setReplacingOrphan, orphanTarget, setOrphanTarget, draggedTag, setDraggedTag, dragOverTag, setDragOverTag,
  } = ui;
  // English name of the tag being edited (shown when the app is in English).
  const [englishDraft, setEnglishDraft] = useState('');

  const currentTags = tagCategory === 'food' ? foodTags : activityTags;
  const setCurrentTags = tagCategory === 'food' ? setFoodTags : setActivityTags;
  const currentDisabled = tagCategory === 'food' ? disabledFoodTags : disabledActivityTags;
  const setCurrentDisabled = tagCategory === 'food' ? setDisabledFoodTags : setDisabledActivityTags;
  const saveTag = () => {
    const name = tagDraft.trim();
    if (!name) return;
    if (currentTags.some((tag) => tag.toLowerCase() === name.toLowerCase() && tag !== editingTag)) return;
    if (!editingTag && currentTags.length >= 30) return;
    if (editingTag) {
      if (editingTag !== name) {
        const oldName = editingTag;
        const field = tagCategory === 'food' ? 'tags' : 'activity';
        const rename = (items: string[]) => Array.from(new Set(items.map((tag) => tag === oldName ? name : tag)));
        setJournalEntries((entries) => entries.map((entry) =>
          entry[field].includes(oldName) ? { ...entry, [field]: rename(entry[field]) } : entry));
        setFilterTags(rename);
      }
      setCurrentTags((items) => items.map((tag) => tag === editingTag ? name : tag));
      setCurrentDisabled((items) => items.map((tag) => tag === editingTag ? name : tag));
      setTagIcons((items) => {
        const next = { ...items, [name]: tagIcon };
        if (editingTag !== name) delete next[editingTag];
        return next;
      });
    } else {
      setCurrentTags((items) => [...items, name]);
      setTagIcons((items) => ({ ...items, [name]: tagIcon }));
    }
    setTagEnglishNames((items) => {
      const next = { ...items };
      if (editingTag && editingTag !== name) delete next[editingTag];
      if (englishDraft.trim()) next[name] = englishDraft.trim();
      else delete next[name];
      return next;
    });
    setTagEditorOpen(false);
    setEditingTag(null);
    setTagDraft('');
  };
  // Tags that are stored in entries of the current category but are no longer
  // in the tag list (deleted, renamed before renaming updated entries, or restored).
  const currentEntryField = tagCategory === 'food' ? 'tags' : 'activity';
  const tagEntryCount = (tag: string) => journalEntries.filter((entry) => entry[currentEntryField].includes(tag)).length;
  const orphanTags = Array.from(journalEntries.reduce((counts, entry) => {
    for (const tag of entry[currentEntryField]) {
      if (!currentTags.includes(tag)) counts.set(tag, (counts.get(tag) || 0) + 1);
    }
    return counts;
  }, new Map<string, number>()), ([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ru'));
  const restoreOrphanTag = (tag: string) => {
    if (currentTags.length >= 30 || currentTags.includes(tag)) return;
    setCurrentTags((items) => [...items, tag]);
  };
  const replaceOrphanTag = (oldTag: string, newTag: string, count: number) => {
    if (!newTag || !currentTags.includes(newTag)) return;
    if (!window.confirm(t('Заменить «{old}» на «{new}» в записях ({count})? Это действие нельзя отменить.', { old: displayTag(oldTag), new: displayTag(newTag), count }))) return;
    const field = currentEntryField;
    setJournalEntries((entries) => entries.map((entry) => entry[field].includes(oldTag)
      ? { ...entry, [field]: Array.from(new Set(entry[field].map((tag) => tag === oldTag ? newTag : tag))) }
      : entry));
    setFilterTags((items) => Array.from(new Set(items.map((tag) => tag === oldTag ? newTag : tag))));
    setReplacingOrphan(null);
    setOrphanTarget('');
  };
  const renameEntryCount = editingTag
    ? journalEntries.filter((entry) => (tagCategory === 'food' ? entry.tags : entry.activity).includes(editingTag)).length
    : 0;
  const reorderTag = (sourceTag: string, targetTag: string) => {
    if (sourceTag === targetTag) return;
    setCurrentTags((items) => {
      const from = items.indexOf(sourceTag);
      const to = items.indexOf(targetTag);
      if (from < 0 || to < 0) return items;
      const next = [...items];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const removeTag = (tag: string) => {
    setCurrentTags((items) => items.filter((item) => item !== tag));
    setCurrentDisabled((items) => items.filter((item) => item !== tag));
    setTagIcons((items) => { const next = { ...items }; delete next[tag]; return next; });
    setTagEnglishNames((items) => { const next = { ...items }; delete next[tag]; return next; });
    setDeleteTag(null);
  };

  // The edit form opens under the tag being edited (or at the top for a new tag)
  // and is scrolled into view so it is visible without scrolling by hand.
  const editPanelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tagEditorOpen) editPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [tagEditorOpen, editingTag]);
  const editPanel = (
    <div className="tag-edit-panel" ref={editPanelRef}>
      <label>{t('Название тега')}
        <input value={tagDraft} maxLength={30} onChange={(event) => setTagDraft(event.target.value)} placeholder={t('Например, Салат')} />
      </label>
      {editingTag && tagDraft.trim() && tagDraft.trim() !== editingTag && renameEntryCount > 0 && (
        <span className="tag-rename-note">{t('Название изменится и в записях дневника: {count}', { count: renameEntryCount })}</span>
      )}
      <label>{t('Название на английском')}
        <input value={englishDraft} maxLength={30} onChange={(event) => setEnglishDraft(event.target.value)} placeholder={standardEnglishName(tagDraft) || t('Необязательно, например Salad')} />
      </label>
      <span className="muted">{t('Выбери значок')}</span>
      <div className="tag-icon-picker">
        {tagIconOptions.map(({ value, label }) => (
          <button
            type="button"
            key={value}
            title={t(label)}
            aria-label={t(label)}
            aria-pressed={tagIcon === value}
            className={tagIcon === value ? 'selected' : ''}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setTagIcon(value);
            }}
          >
            <TagGlyph name={value} size={18} />
            <span className="tag-icon-label">{t(label)}</span>
          </button>
        ))}
      </div>
      <div className="tag-edit-actions">
        <button onClick={() => { setTagEditorOpen(false); setEditingTag(null); }}>{t('Отмена')}</button>
        <button className="primary" disabled={!tagDraft.trim() || (currentTags.some((tag) => tag.toLowerCase() === tagDraft.trim().toLowerCase() && tag !== editingTag))} onClick={saveTag}>{t('Сохранить')}</button>
      </div>
    </div>
  );

  return (
    <section className="settings-page tag-management">
      <p className="muted">{t('Две категории тегов. До 30 тегов в каждой.')}</p>
      <div className="tag-category-switch">
        <button className={tagCategory === 'food' ? 'active' : ''} onClick={() => { setTagCategory('food'); setTagEditorOpen(false); setDeleteTag(null); setReplacingOrphan(null); }}>{t('Тип еды')}</button>
        <button className={tagCategory === 'activity' ? 'active' : ''} onClick={() => { setTagCategory('activity'); setTagEditorOpen(false); setDeleteTag(null); setReplacingOrphan(null); }}>{t('Активность')}</button>
      </div>
      <div className="tag-management-heading">
        <span>{t('{count} из 30 тегов', { count: currentTags.length })}</span>
        <button className="tag-add-button" disabled={currentTags.length >= 30} onClick={() => { setEditingTag(null); setTagDraft(''); setEnglishDraft(''); setTagIcon('tag'); setTagEditorOpen(true); }}>{t('+ Добавить тег')}</button>
      </div>
      {tagEditorOpen && !editingTag && editPanel}
      <div className="tag-management-hint">
        <button type="button" className="tag-hint-toggle" aria-expanded={tagHintOpen} onClick={() => setTagHintOpen((open) => !open)}>
          <span>{t('Подсказка')}</span><span aria-hidden="true">{tagHintOpen ? '⌃' : '⌄'}</span>
        </button>
        {tagHintOpen && (
          <div className="tag-hint-content">
            <p>{t('На компьютере перетаскивай тег мышью. На телефоне удерживай значок с точками и перемещай тег.')}</p>
            <p><b>✎</b> {t('— изменить название и значок.')}</p>
            <p><b>Ⅱ</b> {t('— отключить тег: он не будет предлагаться в новых записях, фильтрах и аналитике, но останется в старых записях. Нажми')} <b>✓</b>{t(', чтобы включить его снова.')}</p>
            <p><b>×</b> {t('— удалить тег.')}</p>
          </div>
        )}
      </div>
      <div className="managed-tag-list">
        {currentTags.map((tag) => (
          <Fragment key={tag}>
          <div
            className={`managed-tag${currentDisabled.includes(tag) ? ' disabled' : ''}${draggedTag === tag ? ' dragging' : ''}${dragOverTag === tag && draggedTag !== tag ? ' drag-over' : ''}`}
            data-managed-tag={tag}
            draggable
            onDragStart={(event) => {
              setDraggedTag(tag);
              event.dataTransfer.effectAllowed = 'move';
              event.dataTransfer.setData('text/plain', tag);
            }}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; setDragOverTag(tag); }}
            onDrop={(event) => {
              event.preventDefault();
              const source = event.dataTransfer.getData('text/plain') || draggedTag;
              if (source) reorderTag(source, tag);
              setDraggedTag(null);
              setDragOverTag(null);
            }}
            onDragEnd={() => { setDraggedTag(null); setDragOverTag(null); }}
            onPointerUp={(event) => {
              if (event.pointerType !== 'touch' || !draggedTag) return;
              const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-managed-tag]')?.dataset.managedTag;
              if (target) reorderTag(draggedTag, target);
              setDraggedTag(null);
              setDragOverTag(null);
            }}
            onPointerCancel={() => { setDraggedTag(null); setDragOverTag(null); }}
          >
            <span className="managed-tag-drag-handle" aria-label={t('Перетащить тег')} onPointerDown={(event) => {
              if (event.pointerType === 'touch') { event.preventDefault(); setDraggedTag(tag); setDragOverTag(tag); }
            }} onPointerMove={(event) => {
              if (event.pointerType !== 'touch' || !draggedTag) return;
              const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-managed-tag]')?.dataset.managedTag;
              if (target) setDragOverTag(target);
            }}><GripVertical size={17} /></span>
            <span className="managed-tag-icon"><TagGlyph name={tagIcons[tag] || defaultTagIcon(tag)} size={18} /></span>
            <span className="managed-tag-name">{displayTag(tag)}</span>
            {currentDisabled.includes(tag) && <small>{t('Отключён')}</small>}
            <div className="managed-tag-actions">
              <button aria-label={t('Изменить')} onClick={() => { setEditingTag(tag); setTagDraft(tag); setEnglishDraft(tagEnglishNames[tag] || ''); setTagIcon(tagIcons[tag] || defaultTagIcon(tag)); setTagEditorOpen(true); }}>✎</button>
              <button aria-label={currentDisabled.includes(tag) ? t('Включить') : t('Отключить')} onClick={() => setCurrentDisabled((items) => items.includes(tag) ? items.filter((item) => item !== tag) : [...items, tag])}>{currentDisabled.includes(tag) ? '✓' : 'Ⅱ'}</button>
              <button aria-label={t('Удалить')} onClick={() => setDeleteTag(tag)}>×</button>
            </div>
            {deleteTag === tag && (
              <div className="tag-delete-confirm">
                <span>{t('Удалить тег «{tag}»?', { tag: displayTag(tag) })}{tagEntryCount(tag) > 0 && ' ' + t('Тег есть в записях: {count}. В них он сохранится, но не будет учитываться в фильтрах и аналитике.', { count: tagEntryCount(tag) })}</span>
                <button onClick={() => setDeleteTag(null)}>{t('Отмена')}</button>
                <button className="danger" onClick={() => removeTag(tag)}>{t('Удалить')}</button>
              </div>
            )}
          </div>
          {tagEditorOpen && editingTag === tag && editPanel}
          </Fragment>
        ))}
      </div>
      {orphanTags.length > 0 && (
        <div className="orphan-tags">
          <button type="button" className="tag-hint-toggle" aria-expanded={orphanTagsOpen} onClick={() => setOrphanTagsOpen((open) => !open)}>
            <span>{t('Теги из старых записей ({count})', { count: orphanTags.length })}</span><span aria-hidden="true">{orphanTagsOpen ? '⌃' : '⌄'}</span>
          </button>
          {orphanTagsOpen && (
            <>
              <p className="orphan-tags-note">{t('Этих тегов нет в списке, но они остались в записях: например, после удаления или переименования тега. Перед заменой лучше сделать резервную копию.')}</p>
              {orphanTags.map(({ tag, count }) => (
                <div className="orphan-tag" key={tag}>
                  <div className="orphan-tag-title">
                    <span className="managed-tag-icon"><TagGlyph name={tagIcons[tag] || defaultTagIcon(tag)} size={18} /></span>
                    <strong>{displayTag(tag)}</strong>
                    <small>{t('записей: {count}', { count })}</small>
                  </div>
                  {replacingOrphan === tag ? (
                    <div className="orphan-tag-replace">
                      <select value={orphanTarget} onChange={(event) => setOrphanTarget(event.target.value)} aria-label={t('Заменить на тег')}>
                        <option value="">{t('Выбери тег…')}</option>
                        {currentTags.map((item) => <option key={item} value={item}>{displayTag(item)}</option>)}
                      </select>
                      <div className="orphan-tag-actions">
                        <button type="button" onClick={() => { setReplacingOrphan(null); setOrphanTarget(''); }}>{t('Отмена')}</button>
                        <button type="button" className="primary" disabled={!orphanTarget} onClick={() => replaceOrphanTag(tag, orphanTarget, count)}>{t('Заменить')}</button>
                      </div>
                    </div>
                  ) : (
                    <div className="orphan-tag-actions">
                      <button type="button" disabled={currentTags.length >= 30} onClick={() => restoreOrphanTag(tag)}>{t('Вернуть в список')}</button>
                      <button type="button" disabled={currentTags.length === 0} onClick={() => { setReplacingOrphan(tag); setOrphanTarget(''); }}>{t('Заменить на…')}</button>
                    </div>
                  )}
                </div>
              ))}
              {currentTags.length >= 30 && <p className="orphan-tags-note">{t('В списке уже 30 тегов: чтобы вернуть тег, сначала удали какой-нибудь другой.')}</p>}
            </>
          )}
        </div>
      )}
    </section>
  );
}
