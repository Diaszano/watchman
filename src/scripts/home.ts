import type { AnimationCategory } from '../lib/animations/previews';
import { filterAnimations } from '../lib/animations/previews';
import { nextIndex } from '../lib/roving';
import { withBase } from '../lib/url';
import { bindDialog } from './dialog';
import { initPage } from './page';
import { initSettingsPanel } from './settings-panel';
import { settings } from './settings-store';

// Links from the React version used hash routes
if (location.hash === '#/play') location.replace(withBase('/play/'));

initPage();

const shortcuts = bindDialog(document.querySelector<HTMLDialogElement>('#shortcuts-dialog')!);
document.querySelector('[data-open="shortcuts"]')!.addEventListener('click', shortcuts.open);
const settingsPanel = initSettingsPanel(
  document.querySelector<HTMLDialogElement>('#settings-panel')!,
);
document.querySelector('[data-open="settings"]')!.addEventListener('click', settingsPanel.open);

const play = () => location.assign(withBase('/play/'));
const search = document.querySelector<HTMLInputElement>('[data-search]')!;
const clearInput = document.querySelector<HTMLButtonElement>('[data-clear-input]')!;
const searchHint = document.querySelector<HTMLElement>('[data-search-hint]')!;
const grid = document.querySelector<HTMLElement>('[data-animation-grid]')!;
const empty = document.querySelector<HTMLElement>('[data-empty-state]')!;
const cards = [...document.querySelectorAll<HTMLButtonElement>('[data-animation-id]')];
const segments = [
  ...document.querySelectorAll<HTMLButtonElement>('[data-segmented="category"] [data-segment]'),
];
let category = 'all' as AnimationCategory | 'all';

function filter(): void {
  const found = filterAnimations(search.value, category, settings.getState().lang);
  const ids = new Set(found.map((a) => a.id));
  for (const card of cards) card.hidden = !ids.has(card.dataset.animationId!);
  grid.hidden = ids.size === 0;
  empty.hidden = ids.size > 0;
  clearInput.hidden = !search.value;
  searchHint.hidden = !!search.value;
}

function clearSearch(): void {
  search.value = '';
  filter();
}

function chooseSegment(index: number): void {
  segments.forEach((segment, i) => {
    segment.setAttribute('aria-pressed', String(i === index));
    segment.tabIndex = i === index ? 0 : -1;
  });
  category = segments[index]!.dataset.segment as AnimationCategory | 'all';
  filter();
}

function syncSelected(): void {
  const { animationId } = settings.getState();
  for (const card of cards) {
    card.setAttribute('aria-pressed', String(card.dataset.animationId === animationId));
  }
}

search.addEventListener('input', filter);
clearInput.addEventListener('click', () => {
  clearSearch();
  search.focus();
});
document.querySelector('[data-clear-search]')!.addEventListener('click', clearSearch);

segments.forEach((segment, i) => {
  segment.addEventListener('click', () => chooseSegment(i));
  segment.addEventListener('keydown', (event) => {
    const next = nextIndex(event.key, i, segments.length);
    if (next === null) return;
    event.preventDefault();
    chooseSegment(next);
    segments[next]!.focus();
  });
});

for (const card of cards) {
  card.addEventListener('click', () => {
    settings.getState().set('animationId', card.dataset.animationId!);
    play();
  });
}
document.querySelector('[data-start]')!.addEventListener('click', play);

// ⌘K or / focuses the search
window.addEventListener('keydown', (event) => {
  const tag = document.activeElement?.tagName;
  const wants =
    event.key === '/' || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k');
  if (wants && tag !== 'INPUT' && tag !== 'TEXTAREA') {
    event.preventDefault();
    search.focus();
  }
});

settings.subscribe((state, prev) => {
  if (state.animationId !== prev.animationId) syncSelected();
  if (state.lang !== prev.lang) filter();
});
syncSelected();
filter();
