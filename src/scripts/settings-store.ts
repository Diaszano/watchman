import { createStore, type StoreApi } from 'zustand/vanilla';
import { createJSONStorage, persist, type PersistStorage } from 'zustand/middleware';
import type { Settings } from '../lib/types';
import { defaultSettings, migrateSettings, sanitizeSettings } from '../lib/settings';

export const SETTINGS_KEY = 'watchman-settings';

export interface SettingsState extends Settings {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  reset: () => void;
}

export type SettingsStore = StoreApi<SettingsState>;

function getSafeStorage(): Storage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const testKey = '__watchman_storage_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return window.localStorage;
    }
  } catch {
    // Storage unavailable or disabled
  }

  const memory = new Map<string, string>();
  return {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, val: string) => {
      memory.set(key, String(val));
    },
    removeItem: (key: string) => {
      memory.delete(key);
    },
    clear: () => {
      memory.clear();
    },
    key: (i: number) => Array.from(memory.keys())[i] ?? null,
    get length() {
      return memory.size;
    },
  } as Storage;
}

function resilient(storage: Storage): PersistStorage<Settings> {
  const base = createJSONStorage<Settings>(() => storage);
  return {
    getItem: (name) => {
      try {
        return base?.getItem(name) ?? null;
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      try {
        base?.setItem(name, value);
      } catch {
        // In-memory state keeps working without throwing
      }
    },
    removeItem: (name) => {
      try {
        base?.removeItem(name);
      } catch {
        // Silently ignore
      }
    },
  };
}

export function createSettingsStore(
  storage: Storage = getSafeStorage(),
  defaults: Settings = defaultSettings,
): SettingsStore {
  const fresh = (): Settings => ({ ...defaults, playlist: [...defaults.playlist] });
  return createStore<SettingsState>()(
    persist<SettingsState, [], [], Settings>(
      (set) => ({
        ...fresh(),
        set: (key, value) => set((state) => sanitizeSettings({ ...state, [key]: value }, defaults)),
        reset: () => set(fresh()),
      }),
      {
        name: SETTINGS_KEY,
        storage: resilient(storage),
        partialize: ({ set: _set, reset: _reset, ...persisted }) =>
          sanitizeSettings(persisted, defaults),
        version: 2,
        migrate: (persisted, version) => migrateSettings(persisted, version, defaults),
        merge: (persisted, current) => ({
          ...current,
          ...sanitizeSettings(persisted, defaults),
          set: current.set,
          reset: current.reset,
        }),
      },
    ),
  );
}

export const settings: SettingsStore = createSettingsStore();
