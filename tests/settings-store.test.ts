import { describe, expect, test } from 'bun:test';
import { defaultSettings } from '../src/lib/settings';
import { createSettingsStore } from '../src/scripts/settings-store';

function memoryStorage(): Storage {
  const memory = new Map<string, string>();
  return {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, String(value)),
    removeItem: (key: string) => void memory.delete(key),
    clear: () => memory.clear(),
    key: (i: number) => Array.from(memory.keys())[i] ?? null,
    get length() {
      return memory.size;
    },
  } as Storage;
}

describe('settings store', () => {
  test('persists under the same key and envelope as before', () => {
    const storage = memoryStorage();
    createSettingsStore(storage).getState().set('speed', 2);
    const saved = JSON.parse(storage.getItem('watchman-settings')!);
    expect(saved.version).toBe(2);
    expect(saved.state.speed).toBe(2);
    expect(saved.state).not.toHaveProperty('set');
    expect(saved.state).not.toHaveProperty('reset');
    expect(saved.state).not.toHaveProperty('backgroundImage');
    expect(JSON.stringify(saved)).not.toContain('data:image');
  });

  test('restores a saved choice and resets to the detected language', () => {
    const storage = memoryStorage();
    const defaults = { ...defaultSettings, lang: 'pt' as const };
    const first = createSettingsStore(storage, defaults);
    expect(first.getState().lang).toBe('pt');
    first.getState().set('lang', 'en');
    const second = createSettingsStore(storage, defaults);
    expect(second.getState().lang).toBe('en');
    second.getState().reset();
    expect(second.getState().lang).toBe('pt');
  });

  test('loads a v1 payload written by an old release', () => {
    const storage = memoryStorage();
    storage.setItem(
      'watchman-settings',
      JSON.stringify({ state: { speed: 1.5, backgroundImage: 'data:x' }, version: 1 }),
    );
    const state = createSettingsStore(storage).getState();
    expect(state.speed).toBe(1.5);
    expect(state.backgroundImageId).toBeNull();
  });

  test('clears persisted settings through the store', () => {
    const storage = memoryStorage();
    const store = createSettingsStore(storage);
    store.getState().set('speed', 2);
    expect(storage.getItem('watchman-settings')).not.toBeNull();
    (store as unknown as { persist: { clearStorage(): void } }).persist.clearStorage();
    expect(storage.getItem('watchman-settings')).toBeNull();
    expect(createSettingsStore(storage).getState().speed).toBe(defaultSettings.speed);
  });

  test('creates a fresh default playlist on reset', () => {
    const store = createSettingsStore(memoryStorage());
    store.getState().reset();
    const first = store.getState().playlist;
    first.push('dvd');
    store.getState().reset();
    expect(store.getState().playlist).toEqual([]);
    expect(store.getState().playlist).not.toBe(first);
    expect(defaultSettings.playlist).toEqual([]);
  });

  test('survives corrupted JSON and a storage that throws', () => {
    const corrupted = memoryStorage();
    corrupted.setItem('watchman-settings', '{malformed json');
    const fromCorrupted = createSettingsStore(corrupted).getState();
    expect(fromCorrupted.speed).toBe(defaultSettings.speed);
    expect(typeof fromCorrupted.set).toBe('function');
    expect(typeof fromCorrupted.reset).toBe('function');

    const blocked = {
      ...memoryStorage(),
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    } as Storage;
    const store = createSettingsStore(blocked);
    expect(() => store.getState().set('speed', 2)).not.toThrow();
    expect(store.getState().speed).toBe(2);
  });

  test('a stored state cannot overwrite set and reset', () => {
    const storage = memoryStorage();
    storage.setItem(
      'watchman-settings',
      JSON.stringify({ state: { speed: 1.8, set: 'x', reset: 1, unknownProp: 't' }, version: 2 }),
    );
    const state = createSettingsStore(storage).getState();
    expect(state.speed).toBe(1.8);
    expect(typeof state.set).toBe('function');
    expect(typeof state.reset).toBe('function');
    expect(state).not.toHaveProperty('unknownProp');
  });
});
