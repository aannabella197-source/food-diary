import type { Theme } from '../types';
import type { LanguageSetting } from '../i18n';
import { t } from '../i18n';

type Props = {
  theme: Theme;
  onChange: (theme: Theme) => void;
  language: LanguageSetting;
  onLanguageChange: (language: LanguageSetting) => void;
};

type Option<T> = { value: T; label: string; description: string };

function OptionList<T extends string>({ options, value, onChange }: { options: Option<T>[]; value: T; onChange: (value: T) => void }) {
  return (
    <div className="theme-options">
      {options.map((option) => (
        <button
          key={option.value}
          className={value === option.value ? 'theme-option selected' : 'theme-option'}
          onClick={() => onChange(option.value)}
        >
          <span className="theme-radio" aria-hidden="true">{value === option.value ? '✓' : ''}</span>
          <span className="theme-option-copy">
            <strong>{option.label}</strong>
            <small>{option.description}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

export function AppearancePage({ theme, onChange, language, onLanguageChange }: Props) {
  return (
    <section className="settings-page">
      <p className="muted">{t('Выбери, как будет выглядеть дневник')}</p>
      <OptionList<Theme>
        value={theme}
        onChange={onChange}
        options={[
          { value: 'light', label: t('Светлая'), description: t('Светлый фон и спокойные зелёные оттенки') },
          { value: 'dark', label: t('Тёмная'), description: t('Тёмный фон, комфортный при слабом освещении') },
          { value: 'system', label: t('Системная'), description: t('Как в настройках устройства') },
        ]}
      />
      <h2 className="appearance-heading">Язык / Language</h2>
      <OptionList<LanguageSetting>
        value={language}
        onChange={onLanguageChange}
        options={[
          { value: 'ru', label: 'Русский', description: 'Интерфейс на русском языке' },
          { value: 'en', label: 'English', description: 'Interface in English' },
          { value: 'system', label: t('Как в телефоне'), description: t('Язык из настроек устройства') },
        ]}
      />
    </section>
  );
}
