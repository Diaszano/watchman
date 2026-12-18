export const wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

export interface WakeLock {
  setEnabled(enabled: boolean): void;
  destroy(): void;
}

/**
 * Holds a screen wake lock while enabled. Reacquires automatically after the OS
 * releases it (e.g. tab hidden then shown). Degrades silently when the API is unsupported.
 */
export function createWakeLock(): WakeLock {
  let sentinel: WakeLockSentinel | null = null;
  let active = false;
  // Bumped on every enable/disable so a late acquire() can tell it was superseded.
  let generation = 0;

  const acquire = async (gen: number) => {
    try {
      const acquired = await navigator.wakeLock.request('screen');
      if (gen !== generation) {
        await acquired.release();
        return;
      }
      sentinel = acquired;
    } catch {
      // Degrade silently when acquire fails
    }
  };

  const onVisible = () => {
    if (document.visibilityState === 'visible' && (!sentinel || sentinel.released)) {
      void acquire(generation);
    }
  };

  const setEnabled = (enabled: boolean) => {
    if (enabled === active) return;
    active = enabled;
    generation++;
    if (enabled) {
      if (!wakeLockSupported) return;
      void acquire(generation);
      document.addEventListener('visibilitychange', onVisible);
    } else {
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release().catch(() => {});
      sentinel = null;
    }
  };

  return { setEnabled, destroy: () => setEnabled(false) };
}
