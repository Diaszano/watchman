import { useEffect, useRef, useState, type RefObject } from 'react';
import { createAnimationLoop, type AnimationLoop } from '@/scripts/animation-loop';
import { settings } from '@/scripts/settings-store';

interface Options {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  backgroundRef?: RefObject<HTMLDivElement | null>;
  paused: boolean;
  onFps?: (fps: number) => void;
  customImageUrl: string | null;
}

/** Thin adapter: the loop lives in src/scripts/animation-loop.ts. */
export const useAnimationLoop = ({
  canvasRef,
  backgroundRef,
  paused,
  onFps,
  customImageUrl,
}: Options): void => {
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const onFpsRef = useRef(onFps);
  onFpsRef.current = onFps;

  const customImageUrlRef = useRef(customImageUrl);
  customImageUrlRef.current = customImageUrl;

  const backgroundRefRef = useRef(backgroundRef);
  backgroundRefRef.current = backgroundRef;

  const loopRef = useRef<AnimationLoop | null>(null);

  const [canvasNode, setCanvasNode] = useState<HTMLCanvasElement | null>(() => canvasRef.current);

  useEffect(() => {
    if (!canvasNode && canvasRef.current) {
      setCanvasNode(canvasRef.current);
    }
  });

  const canvas = canvasNode ?? canvasRef.current;

  useEffect(() => {
    if (!canvas) return;
    const loop = createAnimationLoop({
      canvas,
      background: backgroundRefRef.current?.current,
      store: settings,
      getCustomImageUrl: () => customImageUrlRef.current,
      onFps: (fps) => onFpsRef.current?.(fps),
      paused: pausedRef.current,
    });
    loopRef.current = loop;
    return () => {
      loop.destroy();
      loopRef.current = null;
    };
  }, [canvas]);

  useEffect(() => {
    loopRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    if (pausedRef.current && customImageUrl !== undefined) {
      loopRef.current?.invalidate();
    }
  }, [customImageUrl]);
};
