import { useStore } from 'zustand';
import { settings, type SettingsState } from '@/scripts/settings-store';

export { defaultSettings, migrateSettings, sanitizeSettings } from '@/lib/settings';
export type { SettingsState };

const identity = (state: SettingsState) => state;

export const useSettings = Object.assign(
  <T = SettingsState>(selector: (state: SettingsState) => T = identity as never) =>
    useStore(settings, selector),
  { getState: settings.getState, setState: settings.setState, subscribe: settings.subscribe },
);
