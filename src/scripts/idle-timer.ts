export interface IdleTimer {
  /** Restarts the countdown. */
  poke(): void;
  destroy(): void;
}

export function createIdleTimer(onIdle: () => void, delayMs = 3000): IdleTimer {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const destroy = () => clearTimeout(timer);
  return {
    poke() {
      destroy();
      timer = setTimeout(onIdle, delayMs);
    },
    destroy,
  };
}
