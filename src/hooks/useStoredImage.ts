import { useEffect, useState } from 'react';
import { createStoredImage } from '../scripts/stored-image';

interface StoredImageState {
  url: string | null;
}

export const useStoredImage = (id: string | null): StoredImageState => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const image = createStoredImage(setUrl);
    image.setId(id);
    return () => image.destroy();
  }, [id]);

  return { url };
};
