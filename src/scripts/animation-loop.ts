import { getAnimation as registryGetAnimation, getNextInPlaylist } from '../lib/animations';
import type { Animation, AnimationMeta, Settings } from '../lib/types';
import type { SettingsStore } from './settings-store';

export interface AnimationLoopOptions {
  canvas: HTMLCanvasElement;
  /** Drifts together with the canvas when anti burn-in is on. */
  background?: HTMLElement | null;
  store: SettingsStore;
  getCustomImageUrl: () => string | null;
  /** Called about 4 times a second, only while settings.showFps is true. */
  onFps?: (fps: number) => void;
  /** Defaults to the registry; tests pass a spy. */
  getAnimation?: (id: string) => AnimationMeta;
  paused?: boolean;
}

export interface AnimationLoop {
  setPaused(paused: boolean): void;
  /** Redraws one frame; used while paused, after the custom image changes. */
  invalidate(): void;
  destroy(): void;
}

/**
 * Owns the requestAnimationFrame loop. Reads settings via getState() each frame
 * so tuning is live. Handles DPR/4K sizing, FPS cap, tab-visibility pause,
 * anti-burn-in drift, and playlist auto-switch.
 * Never returns null: without a 2D context every method is a no-op.
 */
export function createAnimationLoop(options: AnimationLoopOptions): AnimationLoop {
  const { canvas, background, store, getCustomImageUrl, onFps } = options;
  const getAnimation = options.getAnimation ?? registryGetAnimation;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setPaused() {}, invalidate() {}, destroy() {} };

  let paused = options.paused ?? false;
  let raf = 0;
  let lastCallbackTime = performance.now();
  let lastRenderTime = lastCallbackTime;
  let time = 0;
  let accum = 0; // fps-cap accumulator
  let fpsAccum = 0;
  let fpsFrames = 0;
  let visible = !document.hidden;

  let currentId = store.getState().animationId;
  let instance: Animation = getAnimation(currentId).create();
  let switchTimer = 0;

  // Anti burn-in drift state.
  let offX = 0;
  let offY = 0;
  let targetX = 0;
  let targetY = 0;
  let driftTimer = 0;

  // Cached DOM style states to avoid per-frame DOM style recalculation.
  let lastOpacity = '';

  let cssW = canvas.clientWidth;
  let cssH = canvas.clientHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const applyStyles = (s: Settings) => {
    const nextOpacity = String(s.animationId === 'solid' ? 1 : s.opacity);
    if (nextOpacity !== lastOpacity) {
      canvas.style.opacity = nextOpacity;
      lastOpacity = nextOpacity;
    }
  };

  const drawFrame = (dt: number) => {
    if (cssW <= 0 || cssH <= 0) return;
    const s = store.getState();

    if (s.animationId !== currentId) {
      currentId = s.animationId;
      instance = getAnimation(currentId).create();
    }

    applyStyles(s);

    if (s.animationId === 'solid' || s.animationId === 'colorCycle') {
      offX = offY = targetX = targetY = driftTimer = 0;
    }

    const snappedOffX = Math.round(offX);
    const snappedOffY = Math.round(offY);
    if (background) {
      if (s.antiBurnIn) {
        background.style.transform = `translate(${snappedOffX}px, ${snappedOffY}px)`;
      } else if (background.style.transform) {
        background.style.transform = '';
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, snappedOffX * dpr, snappedOffY * dpr);
    // Clear a margin larger than the viewport so drift never exposes edges.
    ctx.clearRect(-30, -30, cssW + 60, cssH + 60);
    instance.draw({
      ctx,
      width: cssW,
      height: cssH,
      dt,
      time,
      settings: s,
      customImageUrl: getCustomImageUrl(),
    });
  };

  const loop = (now: number) => {
    raf = 0;
    if (!visible || paused) return;

    raf = requestAnimationFrame(loop);

    const callbackElapsed = Math.max(0, (now - lastCallbackTime) / 1000);
    lastCallbackTime = now;

    const s = store.getState();

    // FPS cap.
    if (s.fpsLimit > 0) {
      accum += callbackElapsed;
      const interval = 1 / s.fpsLimit;
      if (accum < interval - 0.001) return;
      accum = accum % interval;
    }

    const dt = Math.min(Math.max(0, now - lastRenderTime) / 1000, 0.1);

    lastRenderTime = now;
    time += dt;

    // FPS report (~4x/sec) only when someone listens and the overlay is on.
    if (onFps && s.showFps) {
      fpsAccum += dt;
      fpsFrames++;
      if (fpsAccum >= 0.25) {
        onFps(Math.round(fpsFrames / fpsAccum));
        fpsAccum = 0;
        fpsFrames = 0;
      }
    }

    // Playlist auto-switch.
    if (s.autoSwitch > 0 && s.playlist.length > 1) {
      switchTimer += dt;
      if (switchTimer >= s.autoSwitch) {
        switchTimer = 0;
        store.getState().set('animationId', getNextInPlaylist(s));
      }
    }

    // Anti burn-in: slow global drift so nothing sits still.
    if (s.antiBurnIn && s.animationId !== 'solid' && s.animationId !== 'colorCycle') {
      driftTimer += dt;
      if (driftTimer > 5) {
        driftTimer = 0;
        targetX = (Math.random() - 0.5) * 24;
        targetY = (Math.random() - 0.5) * 24;
      }
      offX += (targetX - offX) * dt * 0.5;
      offY += (targetY - offY) * dt * 0.5;
    } else {
      offX = offY = 0;
      targetX = targetY = 0;
    }

    drawFrame(dt);
  };

  const startLoop = () => {
    if (raf !== 0 || !visible || paused) return;
    lastCallbackTime = performance.now();
    lastRenderTime = lastCallbackTime;
    accum = 0;
    raf = requestAnimationFrame(loop);
  };

  const stopLoop = () => {
    if (raf !== 0) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w <= 0 || h <= 0) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.floor(w * dpr);
    const targetH = Math.floor(h * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    cssW = w;
    cssH = h;
    if (paused) drawFrame(0);
  };

  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const handleVisibilityChange = () => {
    visible = !document.hidden;
    if (visible && !paused) startLoop();
    else stopLoop();
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  const unsubscribe = store.subscribe((state, prevState) => {
    if (state.animationId !== currentId) {
      currentId = state.animationId;
      instance = getAnimation(currentId).create();
      if (paused) drawFrame(0);
    } else if (paused) {
      if (
        state.size !== prevState.size ||
        state.color !== prevState.color ||
        state.colorPaletteId !== prevState.colorPaletteId ||
        state.customColorPalette !== prevState.customColorPalette ||
        state.opacity !== prevState.opacity ||
        state.customText !== prevState.customText ||
        state.count !== prevState.count ||
        state.antiBurnIn !== prevState.antiBurnIn
      ) {
        if (!state.antiBurnIn) offX = offY = 0;
        drawFrame(0);
      }
    }
  });

  if (!paused) startLoop();
  else drawFrame(0);

  return {
    setPaused(next) {
      paused = next;
      if (paused) stopLoop();
      else startLoop();
    },
    invalidate: () => drawFrame(0),
    destroy() {
      stopLoop();
      ro.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      unsubscribe();
      if (background) background.style.transform = '';
    },
  };
}
