import { expect, test } from 'bun:test';
import './helpers/dom';
import { translate } from '../src/lib/i18n';
import { applyI18n } from '../src/scripts/i18n-dom';

test('translates text and attributes, and can be applied again', () => {
  document.body.innerHTML = `
    <h1 data-i18n="home.choose">x</h1>
    <input data-i18n-attr="placeholder:home.search;aria-label:home.search" />
    <p>untouched</p>`;
  applyI18n(document, 'pt');
  expect(document.querySelector('h1')!.textContent).toBe(translate('pt', 'home.choose'));
  const input = document.querySelector('input')!;
  expect(input.getAttribute('placeholder')).toBe(translate('pt', 'home.search'));
  expect(input.getAttribute('aria-label')).toBe(translate('pt', 'home.search'));
  expect(document.querySelector('p')!.textContent).toBe('untouched');
  applyI18n(document, 'en');
  expect(document.querySelector('h1')!.textContent).toBe(translate('en', 'home.choose'));
});
