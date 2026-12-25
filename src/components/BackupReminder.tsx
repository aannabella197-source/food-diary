import { pluralDays } from '../format';
import { t } from '../i18n';

type Props = {
  // Days since the last backup, or null when there has never been one.
  daysSinceBackup: number | null;
  onCreate: () => void;
  onSnooze: () => void;
};

export function BackupReminder({ daysSinceBackup, onCreate, onSnooze }: Props) {
  return (
    <section className="backup-reminder">
      <p>{daysSinceBackup === null ? t('Резервная копия ещё не создавалась.') : t('Последняя резервная копия — {days} назад.', { days: `${daysSinceBackup} ${pluralDays(daysSinceBackup)}` })} {t('Записи хранятся только на этом устройстве.')}</p>
      <div>
        <button type="button" className="primary" onClick={onCreate}>{t('Создать копию')}</button>
        <button type="button" onClick={onSnooze}>{t('Позже')}</button>
      </div>
    </section>
  );
}
