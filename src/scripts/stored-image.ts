import { imageStorage } from './image-storage';

export interface StoredImage {
  /** Loads the image of `id`; null clears it. The previous object URL is revoked. */
  setId(id: string | null): void;
  destroy(): void;
}

export function createStoredImage(onChange: (url: string | null) => void): StoredImage {
  let url: string | null = null;
  let token = 0; // bumped on every setId/destroy so stale loads are ignored

  const clear = () => {
    token++;
    if (!url) return false;
    URL.revokeObjectURL(url);
    url = null;
    return true;
  };

  return {
    setId(id) {
      const hadUrl = clear();
      if (hadUrl || !id) onChange(null);
      if (!id) return;
      const mine = token;
      imageStorage
        .get(id)
        .then((blob) => {
          if (mine !== token) return;
          url = blob ? URL.createObjectURL(blob) : null;
          onChange(url);
        })
        .catch(() => {
          if (mine === token) onChange(null);
        });
    },
    destroy() {
      clear();
    },
  };
}
