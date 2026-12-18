import { useEffect } from 'react';
import { createWakeLock, wakeLockSupported } from '@/scripts/wake-lock';

/** Holds a screen wake lock while `enabled`; callers can surface `supported` to the user. */
export const useWakeLock = (enabled: boolean): { supported: boolean } => {
  useEffect(() => {
    const lock = createWakeLock();
    lock.setEnabled(enabled);
    return lock.destroy;
  }, [enabled]);

  return { supported: wakeLockSupported };
};
