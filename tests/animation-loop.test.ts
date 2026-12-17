import './helpers/dom';
import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test';
import { defaultSettings } from '../src/lib/settings';
import type { AnimationFrame } from '../src/lib/types';
import { createAnimationLoop, type AnimationLoopOptions } from '../src/scripts/animation-loop';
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

const createCanvas = (width = 800, height = 600) => {
  const canvas = document.createElement('canvas');
  Object.defineProperties(canvas, {
    clientWidth: { value: width, configurable: true },
    clientHeight: { value: height, configurable: true },
  });
  const context = {
    clearRect: mock(),
    setTransform: mock(),
    fillRect: mock(),
    drawImage: mock(),
    createLinearGradient: mock(() => ({ addColorStop: mock() })),
  } as unknown as CanvasRenderingContext2D;
  spyOn(canvas, 'getContext').mockReturnValue(context as never);
  return { canvas, context };
};

const installAnimationFrames = () => {
  let callback: FrameRequestCallback | undefined;
  let nextId = 1;
  const active = new Map<number, FrameRequestCallback>();

  spyOn(globalThis, 'requestAnimationFrame').mockImplementation((next) => {
    const id = nextId++;
    callback = next;
    active.set(id, next);
    return id;
  });
  spyOn(globalThis, 'cancelAnimationFrame').mockImplementation((id) => {
    active.delete(id);
    if (active.size === 0) callback = undefined;
  });

  const runFrame = (now: number) => {
    if (!callback) throw new Error('animation frame callback was not scheduled');
    const cb = callback;
    callback = undefined;
    for (const [id, fn] of active.entries()) {
      if (fn === cb) {
        active.delete(id);
        break;
      }
    }
    cb(now);
  };
  return { runFrame, hasPendingFrame: () => active.size > 0 };
};

const originalResizeObserver = globalThis.ResizeObserver;
const originalDpr = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');

describe('animation loop', () => {
  const draw = mock<(frame: AnimationFrame) => void>();
  const getAnimation = mock((_id: string) => ({ id: 'spy', create: () => ({ draw }) }));
  let store: ReturnType<typeof createSettingsStore>;
  let loop: { destroy(): void } | undefined;

  const start = (options: Partial<AnimationLoopOptions> & { canvas?: HTMLCanvasElement } = {}) => {
    const created = options.canvas
      ? { canvas: options.canvas, context: undefined as never }
      : createCanvas();
    const frames = installAnimationFrames();
    const instance = createAnimationLoop({
      canvas: created.canvas,
      store,
      getCustomImageUrl: () => null,
      getAnimation,
      ...options,
    });
    loop = instance;
    return { ...created, frames, loop: instance };
  };

  beforeEach(() => {
    draw.mockReset();
    getAnimation.mockClear();
    store = createSettingsStore(memoryStorage());
    store.setState({ ...defaultSettings });
    Object.defineProperty(globalThis, 'ResizeObserver', {
      value: class {
        observe() {}
        disconnect() {}
      },
      configurable: true,
      writable: true,
    });
    spyOn(performance, 'now').mockReturnValue(0);
  });

  afterEach(() => {
    loop?.destroy();
    loop = undefined;
    mock.restore();
    Object.defineProperty(globalThis, 'ResizeObserver', {
      value: originalResizeObserver,
      configurable: true,
      writable: true,
    });
    if (originalDpr) Object.defineProperty(window, 'devicePixelRatio', originalDpr);
    else Reflect.deleteProperty(window, 'devicePixelRatio');
  });

  test('preserves elapsed logical time while limiting rendering to 30 FPS', () => {
    store.getState().set('fpsLimit', 30);
    const { frames } = start();

    for (let now = 0; now <= 1_000; now += 16) frames.runFrame(now);
    frames.runFrame(1_000);

    const elapsed = draw.mock.calls.reduce((sum, [frame]) => sum + frame.dt, 0);
    expect(elapsed).toBeCloseTo(1, 2);
    expect(draw.mock.calls.at(-1)?.[0].time).toBeCloseTo(1, 2);
    expect(Math.max(...draw.mock.calls.map(([frame]) => frame.dt))).toBeLessThanOrEqual(0.1);
  });

  test('caps canvas allocation to DPR 2', () => {
    Object.defineProperty(window, 'devicePixelRatio', { value: 3, configurable: true });
    const { canvas, frames } = start();
    frames.runFrame(17);

    expect(canvas.width).toBe(1600);
    expect(canvas.height).toBe(1200);
  });

  test('updates opacity style only when opacity changes and does not write filter to canvas', () => {
    const { canvas } = createCanvas();
    let filterWrites = 0;
    let opacityWrites = 0;
    const style = {
      get filter() {
        return '';
      },
      set filter(_: string) {
        filterWrites++;
      },
      get opacity() {
        return '';
      },
      set opacity(_: string) {
        opacityWrites++;
      },
    };
    Object.defineProperty(canvas, 'style', { value: style, configurable: true });
    const { frames } = start({ canvas });

    frames.runFrame(17);
    frames.runFrame(34);
    frames.runFrame(51);
    expect(filterWrites).toBe(0);
    expect(opacityWrites).toBe(1);

    store.getState().set('brightness', 0.8);
    frames.runFrame(68);
    expect(filterWrites).toBe(0);
    expect(opacityWrites).toBe(1);

    store.getState().set('opacity', 0.5);
    frames.runFrame(85);
    expect(filterWrites).toBe(0);
    expect(opacityWrites).toBe(2);
  });

  test('applies antiBurnIn drift transform to the background and clears it when disabled', () => {
    const background = document.createElement('div');
    store.getState().set('antiBurnIn', true);
    const { context, frames } = start({ background });

    frames.runFrame(17);
    spyOn(Math, 'random').mockReturnValue(0.8);
    frames.runFrame(5100);
    frames.runFrame(5200);

    expect(background.style.transform).toMatch(/^translate\(-?\d+(\.\d+)?px, -?\d+(\.\d+)?px\)$/);
    expect(context.setTransform).toHaveBeenCalled();

    store.getState().set('antiBurnIn', false);
    frames.runFrame(5300);
    expect(background.style.transform).toBe('');
  });

  test('resets background transform when antiBurnIn is disabled while paused', () => {
    const background = document.createElement('div');
    background.style.transform = 'translate(10px, 10px)';
    store.getState().set('antiBurnIn', true);
    start({ background, paused: true });

    store.getState().set('antiBurnIn', false);

    expect(background.style.transform).toBe('');
  });

  test('clears transparently and forwards the resolved custom image URL', () => {
    const { context, frames } = start({ getCustomImageUrl: () => 'blob:custom-logo' });
    frames.runFrame(17);

    expect(context.clearRect).toHaveBeenCalledTimes(1);
    expect(context.fillRect).not.toHaveBeenCalled();
    expect(context.drawImage).not.toHaveBeenCalled();
    expect(draw.mock.calls[0]?.[0].customImageUrl).toBe('blob:custom-logo');
  });

  test('draws, pauses, and resumes preserving animation instance, canvas size, and excluding pause time from dt', () => {
    const { canvas } = createCanvas(800, 600);
    let widthSetCount = 0;
    let currentW = 800;
    Object.defineProperty(canvas, 'width', {
      get: () => currentW,
      set: (v: number) => {
        widthSetCount++;
        currentW = v;
      },
      configurable: true,
    });
    const { frames, loop } = start({ canvas });

    expect(getAnimation).toHaveBeenCalledTimes(1);
    const initialWidthSets = widthSetCount;

    frames.runFrame(17);
    expect(draw).toHaveBeenCalledTimes(1);

    loop.setPaused(true);
    expect(getAnimation).toHaveBeenCalledTimes(1);
    expect(widthSetCount).toBe(initialWidthSets);
    expect(frames.hasPendingFrame()).toBe(false);

    spyOn(performance, 'now').mockReturnValue(517);
    loop.setPaused(false);
    expect(frames.hasPendingFrame()).toBe(true);

    frames.runFrame(534);
    expect(getAnimation).toHaveBeenCalledTimes(1);
    expect(draw.mock.calls.at(-1)![0].dt).toBeCloseTo(0.017, 2);
  });

  test('redraws with dt = 0 upon visual setting change while paused without advancing time or playlist', () => {
    store.getState().set('autoSwitch', 10);
    store.getState().set('playlist', ['dvd', 'clock']);
    start({ paused: true });
    draw.mockClear();

    store.getState().set('size', 80);

    expect(draw).toHaveBeenCalledTimes(1);
    const call = draw.mock.calls[0]![0];
    expect(call.dt).toBe(0);
    expect(call.time).toBe(0);
    expect(store.getState().animationId).toBe('dvd');
  });

  test('does not recreate the animation instance on invalidate, pause or resume', () => {
    const { loop } = start();
    expect(getAnimation).toHaveBeenCalledTimes(1);

    loop.invalidate();
    loop.setPaused(true);
    loop.setPaused(false);
    expect(getAnimation).toHaveBeenCalledTimes(1);
  });

  test('reports FPS only while showFps is on', () => {
    const onFps = mock();
    const { frames } = start({ onFps });
    for (let now = 16; now <= 300; now += 16) frames.runFrame(now);
    expect(onFps).not.toHaveBeenCalled();

    store.getState().set('showFps', true);
    for (let now = 316; now <= 600; now += 16) frames.runFrame(now);
    expect(onFps).toHaveBeenCalled();
  });

  test('does nothing without a 2D context', () => {
    const canvas = document.createElement('canvas');
    spyOn(canvas, 'getContext').mockReturnValue(null);
    const noop = createAnimationLoop({ canvas, store, getCustomImageUrl: () => null });
    expect(() => {
      noop.setPaused(true);
      noop.invalidate();
      noop.destroy();
    }).not.toThrow();
  });
});
