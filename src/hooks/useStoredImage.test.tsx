import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { imageStorage } from '@/scripts/image-storage';
import { useStoredImage } from './useStoredImage';

describe('useStoredImage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('clears the previous image while a replacement is loading', async () => {
    vi.spyOn(imageStorage, 'get').mockImplementation((id) =>
      id === 'a'
        ? Promise.resolve(new Blob(['a'], { type: 'image/png' }))
        : new Promise<Blob | null>(() => {}),
    );
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:a'), revokeObjectURL: vi.fn() });
    const { result, rerender } = renderHook(({ id }: { id: string | null }) => useStoredImage(id), {
      initialProps: { id: 'a' },
    });

    await waitFor(() => expect(result.current.url).toBe('blob:a'));
    rerender({ id: 'b' });

    await waitFor(() => expect(result.current.url).toBeNull());
  });
});
