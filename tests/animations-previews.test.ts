import { expect, test } from 'bun:test';
import { animationIds } from '../src/lib/animations';
import { filterAnimations, previews } from '../src/lib/animations/previews';
import { translate } from '../src/lib/i18n';
import type { Lang } from '../src/lib/types';

test('every animation has a preview', () => {
  for (const id of animationIds) expect(previews[id]).toBeDefined();
});

test('filters by category and by a case-insensitive query', () => {
  const ids = (q: string, c: Parameters<typeof filterAnimations>[1], l: Lang = 'en') =>
    filterAnimations(q, c, l).map((a) => a.id);
  expect(ids('', 'all')).toEqual(animationIds);
  expect(ids('', 'custom')).toEqual(['logo', 'text']);
  expect(ids('  CLOCK ', 'all')).toEqual(['clock']);
  expect(ids('matrix', 'classic')).toEqual([]);
  expect(ids('zzz', 'all')).toEqual([]);
});

test('matches the translated title, the category label and the id', () => {
  const ids = (q: string, l: Lang) => filterAnimations(q, 'all', l).map((a) => a.id);
  expect(ids(translate('pt', 'anim.clock'), 'pt')).toContain('clock');
  expect(ids(translate('pt', 'home.category.custom'), 'pt')).toEqual(['logo', 'text']);
  expect(ids('colorcycle', 'pt')).toEqual(['colorCycle']);
});
