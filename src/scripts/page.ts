import { applyI18n } from './i18n-dom';
import { settings, type SettingsStore } from './settings-store';

/** Applies the language and theme now and on every change, following the system theme. */
export function initPage(store: SettingsStore = settings): void {
  const root = document.documentElement;
  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  const applyTheme = () => {
    const { theme } = store.getState();
    root.classList.toggle('dark', theme === 'dark' || (theme === 'system' && !!media?.matches));
  };
  const applyLang = () => {
    const { lang } = store.getState();
    root.lang = lang;
    applyI18n(document, lang);
  };
  applyTheme();
  applyLang();
  media?.addEventListener?.('change', applyTheme);
  store.subscribe((state, prev) => {
    if (state.theme !== prev.theme) applyTheme();
    if (state.lang !== prev.lang) applyLang();
  });
}
