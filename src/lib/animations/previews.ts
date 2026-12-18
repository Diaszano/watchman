import type { AnimationMeta, Lang } from '../types';
import { translate } from '../i18n';
import { animations } from './index';

export type AnimationCategory = 'classic' | 'effects' | 'custom';

export const previews: Record<string, [symbol: string, category: AnimationCategory]> = {
  dvd: ['DVD', 'classic'],
  solid: ['●', 'classic'],
  colorCycle: ['◉', 'effects'],
  clock: ['12:48', 'classic'],
  particles: ['✦', 'effects'],
  bubbles: ['○', 'effects'],
  starfield: ['✧', 'effects'],
  matrix: ['▦', 'effects'],
  neon: ['⚡', 'effects'],
  shapes: ['◇', 'effects'],
  logo: ['▣', 'custom'],
  text: ['Aa', 'custom'],
};

export const filterAnimations = (
  query: string,
  category: AnimationCategory | 'all',
  lang: Lang,
): AnimationMeta[] => {
  const q = query.trim().toLowerCase();
  return animations.filter((a) => {
    const itemCategory = previews[a.id]?.[1] ?? 'effects';
    if (category !== 'all' && itemCategory !== category) return false;
    if (!q) return true;
    return (
      translate(lang, `anim.${a.id}`).toLowerCase().includes(q) ||
      translate(lang, `home.category.${itemCategory}`).toLowerCase().includes(q) ||
      a.id.toLowerCase().includes(q)
    );
  });
};
