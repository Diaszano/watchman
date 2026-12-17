import { useEffect, useRef } from 'react';
import { bindShortcuts, type ShortcutHandlers } from '@/scripts/shortcuts';

export type { ShortcutHandlers };

/** Global keyboard control. Ignores keys while typing in inputs. */
export const useKeyboardShortcuts = (h: ShortcutHandlers, enabled = true): void => {
  const handlersRef = useRef(h);
  handlersRef.current = h;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(
    () =>
      bindShortcuts(
        {
          toggleFullscreen: () => handlersRef.current.toggleFullscreen(),
          togglePause: () => handlersRef.current.togglePause(),
          nextAnimation: () => handlersRef.current.nextAnimation(),
          prevAnimation: () => handlersRef.current.prevAnimation(),
          toggleSettings: () => handlersRef.current.toggleSettings(),
          toggleShortcuts: () => handlersRef.current.toggleShortcuts?.(),
          escape: () => handlersRef.current.escape?.(),
        },
        () => enabledRef.current,
      ),
    [],
  );
};
