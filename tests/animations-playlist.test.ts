import './helpers/dom';
import { describe, expect, test } from 'bun:test';
import { getNextInPlaylist } from '../src/lib/animations/index';
import { defaultSettings } from '../src/stores/settingsStore';
import type { Settings } from '../src/lib/types';

const base = (over: Partial<Settings>): Settings => ({ ...defaultSettings, ...over });

describe('getNextInPlaylist', () => {
  test('cycles sequentially through the playlist', () => {
    const s = base({
      playlist: ['dvd', 'matrix', 'neon'],
      animationId: 'matrix',
      playlistMode: 'sequential',
    });
    expect(getNextInPlaylist(s)).toBe('neon');
  });

  test('wraps around at the end', () => {
    const s = base({
      playlist: ['dvd', 'matrix'],
      animationId: 'matrix',
      playlistMode: 'sequential',
    });
    expect(getNextInPlaylist(s)).toBe('dvd');
  });

  test('never returns the current animation in random mode', () => {
    const s = base({ playlist: ['dvd', 'matrix'], animationId: 'dvd', playlistMode: 'random' });
    for (let i = 0; i < 20; i++) expect(getNextInPlaylist(s)).not.toBe('dvd');
  });

  test('falls back to the full registry when playlist has <2 items', () => {
    const s = base({ playlist: [], animationId: 'dvd', playlistMode: 'sequential' });
    expect(getNextInPlaylist(s)).toBe('clock'); // second in registry
  });
});
