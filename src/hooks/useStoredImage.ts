import { useEffect, useRef, useState } from 'react';
import { createStoredImage, type StoredImage } from '@/scripts/stored-image';

interface StoredImageState {
  url: string | null;
}

export const useStoredImage = (id: string | null): StoredImageState => {
  const [url, setUrl] = useState<string | null>(null);
  const image = useRef<StoredImage | null>(null);

  // One controller for the hook's lifetime, so a replacement id clears the old URL.
  useEffect(() => {
    image.current = createStoredImage(setUrl);
    return () => image.current?.destroy();
  }, []);

  useEffect(() => {
    image.current?.setId(id);
  }, [id]);

  return { url };
};
