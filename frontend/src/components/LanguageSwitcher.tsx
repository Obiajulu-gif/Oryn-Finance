import { Globe2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { languages } from '@/lib/i18n-resources';

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();

  return (
    <label className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold uppercase tracking-wide text-white/70">
      <Globe2 className="h-4 w-4 text-primary" />
      <span className="sr-only">{t('language.label')}</span>
      <select
        aria-label={t('language.label')}
        value={language}
        onChange={(event) => setLanguage(event.target.value as typeof language)}
        className="bg-transparent text-white outline-none"
      >
        {languages.map((option) => (
          <option key={option.code} value={option.code} className="bg-black text-white">
            {option.shortLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
