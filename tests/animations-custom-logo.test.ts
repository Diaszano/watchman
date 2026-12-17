import './helpers/dom';
import { afterEach, describe, expect, test, mock } from 'bun:test';
import { restoreImage, stubImage } from './helpers/image';
import { defaultSettings } from '../src/stores/settingsStore';
import type { AnimationFrame } from '../src/lib/types';
import { createCustomLogo } from '../src/lib/animations/customLogo';

const frame = (customImageUrl: string | null): AnimationFrame =>
  ({
    ctx: {
      fillText: mock(),
      drawImage: mock(),
      measureText: mock(() => ({ width: 100 })),
    },
    width: 800,
    height: 600,
    dt: 0.016,
    time: 1,
    settings: defaultSettings,
    customImageUrl,
  }) as unknown as AnimationFrame;

afterEach(restoreImage);

describe('custom logo animation', () => {
  test('creates an Image only when the resolved URL changes', () => {
    const images: Array<{ src: string }> = [];
    stubImage(
      mock(function mockImage() {
        const image = { src: '', complete: false, naturalWidth: 0 };
        images.push(image);
        return image;
      }),
    );
    const animation = createCustomLogo();

    animation.draw(frame('blob:first'));
    animation.draw(frame('blob:first'));
    animation.draw(frame('blob:second'));

    expect(images.map((image) => image.src)).toEqual(['blob:first', 'blob:second']);
  });

  test('retains the textual fallback when there is no resolved image', () => {
    const currentFrame = frame(null);

    createCustomLogo().draw(currentFrame);

    expect(currentFrame.ctx.fillText).toHaveBeenCalledWith('Upload a logo in Settings', 400, 300);
  });

  test('does not modify globalAlpha when drawing the logo with custom opacity', () => {
    const recordedAlphas: number[] = [];
    const ctx = {
      fillText: mock(),
      drawImage: mock(() => {
        recordedAlphas.push(ctx.globalAlpha);
      }),
      globalAlpha: 1,
    };
    const image = { src: 'blob:test', complete: true, naturalWidth: 100, naturalHeight: 100 };
    stubImage(
      mock(function mockImage() {
        return image;
      }),
    );
    const animation = createCustomLogo();
    const currentFrame = {
      ...frame('blob:test'),
      ctx: ctx as unknown as CanvasRenderingContext2D,
      settings: { ...defaultSettings, opacity: 0.5 },
    };

    animation.draw(currentFrame);
    expect(recordedAlphas).toEqual([1]);
  });
});
