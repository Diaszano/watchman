import { expect, test } from 'bun:test';
import './helpers/dom';
import { memoryStorage } from './helpers/storage';
import { translate } from '../src/lib/i18n';
import { defaultSettings } from '../src/lib/settings';
import { initPage } from '../src/scripts/page';
import { createSettingsStore } from '../src/scripts/settings-store';

test('applies language and theme now and on every change', () => {
  const store = createSettingsStore(memoryStorage(), {
    ...defaultSettings,
    lang: 'pt',
    theme: 'dark',
  });
  document.body.innerHTML = '<h1 data-i18n="home.choose"></h1>';
  initPage(store);
  expect(document.documentElement.lang).toBe('pt');
  expect(document.documentElement.classList.contains('dark')).toBe(true);
  store.getState().set('theme', 'light');
  store.getState().set('lang', 'en');
  expect(document.documentElement.classList.contains('dark')).toBe(false);
  expect(document.querySelector('h1')!.textContent).toBe(translate('en', 'home.choose'));
});
