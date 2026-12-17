import { getAnimation } from '../lib/animations';
import { translate } from '../lib/i18n';
import { nextIndex } from '../lib/roving';
import type { ColorPaletteStops, PerModeControl, Settings } from '../lib/types';
import { bindDialog, type DialogController } from './dialog';
import { applyI18n } from './i18n-dom';
import { imageStorage } from './image-storage';
import { createImageActions, type ImageKey } from './settings-images';
import { settings, type SettingsStore } from './settings-store';

type Field = HTMLInputElement | HTMLSelectElement;

/** Binds the markup of SettingsPanel.astro to the store. Call once per dialog. */
export function initSettingsPanel(
  dialog: HTMLDialogElement,
  store: SettingsStore = settings,
): DialogController {
  const controller = bindDialog(dialog);
  const all = <T extends HTMLElement>(selector: string) => [
    ...dialog.querySelectorAll<T>(selector),
  ];
  const fields = all<Field>('[data-setting]');
  const stops = all<HTMLInputElement>('[data-palette-stop]');
  const playlist = all<HTMLInputElement>('[data-playlist]');
  const tabs = all<HTMLButtonElement>('[role="tab"]');
  const panels = all<HTMLElement>('[role="tabpanel"]');
  const fileInputs = all<HTMLInputElement>('[data-image]');
  const clearButtons = all<HTMLButtonElement>('[data-image-clear]');
  const actionButtons = all<HTMLButtonElement>('[data-action]');
  const status = dialog.querySelector<HTMLElement>('[data-image-status]')!;
  const uploadError = dialog.querySelector<HTMLElement>('[data-upload-error]')!;
  const animationName = dialog.querySelector<HTMLElement>('[data-animation-name]')!;
  let errorKey: string | null = null;

  const showError = (lang = store.getState().lang) => {
    uploadError.hidden = !errorKey;
    uploadError.textContent = errorKey ? translate(lang, errorKey) : '';
  };

  const images = createImageActions(store, imageStorage, (state) => {
    errorKey = state.errorKey;
    dialog.setAttribute('aria-busy', String(state.busy));
    status.hidden = !state.busy;
    showError();
    for (const el of [...fileInputs, ...clearButtons, ...actionButtons]) el.disabled = state.busy;
  });

  function show(field: Field, value: unknown): void {
    if (field instanceof HTMLInputElement && field.type === 'checkbox') {
      field.checked = value as boolean;
      return;
    }
    const text = String(value);
    // Rewriting an unchanged text field would move its caret
    if (field.value !== text) field.value = text;
    const display = field.closest('label')?.querySelector('[data-display]');
    if (field.type === 'range') {
      const { min, max } = field as HTMLInputElement;
      const progress = ((Number(value) - Number(min)) / (Number(max) - Number(min))) * 100;
      field.style.setProperty('--range-progress', `${progress}%`);
      if (display) display.textContent = text;
    } else if (field.type === 'color' && display) {
      display.textContent = text.toUpperCase();
    }
  }

  function showFor(animationId: string, paletteId: string): void {
    const { controls } = getAnimation(animationId);
    for (const el of all('[data-control]')) {
      el.hidden = !!controls && !controls.includes(el.dataset.control as PerModeControl);
    }
    for (const el of all('[data-when-animation]'))
      el.hidden = el.dataset.whenAnimation !== animationId;
    for (const el of all('[data-when-palette]')) el.hidden = el.dataset.whenPalette !== paletteId;
  }

  function sync(state: Settings, prev?: Settings): void {
    const changed = (key: keyof Settings) => !prev || state[key] !== prev[key];
    for (const field of fields) {
      const key = field.dataset.setting as keyof Settings;
      if (changed(key)) show(field, state[key]);
    }
    if (changed('customColorPalette')) {
      for (const stop of stops)
        show(stop, state.customColorPalette[Number(stop.dataset.paletteStop)]);
    }
    if (changed('playlist')) {
      for (const box of playlist) box.checked = state.playlist.includes(box.dataset.playlist!);
    }
    if (changed('backgroundImageId') || changed('customImageId')) {
      for (const button of clearButtons)
        button.hidden = !state[button.dataset.imageClear as ImageKey];
    }
    if (changed('animationId') || changed('colorPaletteId')) {
      showFor(state.animationId, state.colorPaletteId);
    }
    if (changed('lang')) {
      applyI18n(dialog, state.lang);
      for (const button of clearButtons) {
        const label = `${translate(state.lang, 'settings.clear')} ${translate(state.lang, button.dataset.labelKey!)}`;
        button.setAttribute('aria-label', label);
      }
      showError(state.lang);
    }
    if (changed('animationId') || changed('lang')) {
      animationName.textContent = translate(state.lang, `anim.${state.animationId}`);
    }
  }

  for (const field of fields) {
    const key = field.dataset.setting as keyof Settings;
    field.addEventListener('input', () => {
      const value =
        field instanceof HTMLInputElement && field.type === 'checkbox'
          ? field.checked
          : field.type === 'range' || field.dataset.type === 'number'
            ? Number(field.value)
            : field.value;
      store.getState().set(key, value as Settings[typeof key]);
    });
  }
  for (const stop of stops) {
    stop.addEventListener('input', () => {
      const colors = [...store.getState().customColorPalette] as ColorPaletteStops;
      colors[Number(stop.dataset.paletteStop)] = stop.value;
      store.getState().set('customColorPalette', colors);
    });
  }
  for (const box of playlist) {
    box.addEventListener('input', () => {
      const id = box.dataset.playlist!;
      const current = store.getState().playlist;
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      store.getState().set('playlist', next);
    });
  }

  function selectTab(index: number): void {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      panels[i]!.hidden = i !== index;
    });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(i));
    tab.addEventListener('keydown', (event) => {
      const next = nextIndex(event.key, i, tabs.length);
      if (next === null) return;
      event.preventDefault();
      selectTab(next);
      tabs[next]!.focus();
    });
  });

  dialog.querySelector('[data-action="true-black"]')!.addEventListener('click', () => {
    store.getState().set('background', '#000000');
    store.getState().set('gradientBackground', false);
    void images.clear('backgroundImageId');
  });
  dialog.querySelector('[data-action="reset"]')!.addEventListener('click', () => {
    void images.reset();
  });
  for (const input of fileInputs) {
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      input.value = '';
      if (file) void images.replace(input.dataset.image as ImageKey, file);
    });
  }
  for (const button of clearButtons) {
    button.addEventListener(
      'click',
      () => void images.clear(button.dataset.imageClear as ImageKey),
    );
  }

  sync(store.getState());
  store.subscribe((state, prev) => sync(state, prev));
  return controller;
}
