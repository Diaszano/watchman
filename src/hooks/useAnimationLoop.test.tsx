import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const loop = { setPaused: vi.fn(), invalidate: vi.fn(), destroy: vi.fn() };
vi.mock('@/scripts/animation-loop', () => ({ createAnimationLoop: vi.fn(() => loop) }));

import { createAnimationLoop } from '@/scripts/animation-loop';
import { useAnimationLoop } from './useAnimationLoop';

describe('useAnimationLoop', () => {
  beforeEach(() => vi.clearAllMocks());

  it('keeps one loop across onFps and customImageUrl changes', () => {
    const canvasRef = { current: document.createElement('canvas') };
    const { rerender, unmount } = renderHook(
      (p: { paused: boolean; onFps: () => void; customImageUrl: string | null }) =>
        useAnimationLoop({ canvasRef, ...p }),
      { initialProps: { paused: false, onFps: () => {}, customImageUrl: null as string | null } },
    );
    rerender({ paused: false, onFps: () => {}, customImageUrl: 'blob:a' });
    expect(createAnimationLoop).toHaveBeenCalledTimes(1);
    rerender({ paused: true, onFps: () => {}, customImageUrl: 'blob:a' });
    expect(loop.setPaused).toHaveBeenLastCalledWith(true);
    expect(createAnimationLoop).toHaveBeenCalledTimes(1);
    unmount();
    expect(loop.destroy).toHaveBeenCalledTimes(1);
  });
});
