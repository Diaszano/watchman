import type { imageStorage } from './image-storage';
import type { SettingsStore } from './settings-store';

export type ImageKey = 'backgroundImageId' | 'customImageId';
export interface ImageState {
  busy: boolean;
  /** i18n key: image.invalid, image.tooLarge, image.dimensions or settings.imageSaveFailed */
  errorKey: string | null;
}
export interface ImageActions {
  replace(key: ImageKey, file: File): Promise<void>;
  clear(key: ImageKey): Promise<void>;
  reset(): Promise<void>;
}

const validationKeys = ['image.invalid', 'image.tooLarge', 'image.dimensions'];

/** Validation errors keep their own message; anything else stays generic, never raw. */
function resolveImageError(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  return validationKeys.includes(message) ? message : 'settings.imageSaveFailed';
}

/** While busy, every call returns without doing anything. */
export function createImageActions(
  store: SettingsStore,
  storage: Pick<typeof imageStorage, 'save' | 'remove'>,
  onState: (state: ImageState) => void,
): ImageActions {
  let busy = false;

  async function run(task: () => Promise<string | null>): Promise<void> {
    if (busy) return;
    busy = true;
    onState({ busy, errorKey: null });
    let errorKey: string | null = null;
    try {
      errorKey = await task();
    } catch (error) {
      errorKey = resolveImageError(error);
    } finally {
      busy = false;
      onState({ busy, errorKey });
    }
  }

  return {
    replace: (key, file) =>
      run(async () => {
        const previousId = store.getState()[key];
        const nextId = await storage.save(file);
        store.getState().set(key, nextId);
        if (previousId) {
          // A failed cleanup of the old image is not a failed save
          await storage.remove(previousId).catch(() => undefined);
        }
        return null;
      }),
    clear: (key) =>
      run(async () => {
        const previousId = store.getState()[key];
        store.getState().set(key, null);
        if (previousId) await storage.remove(previousId);
        return null;
      }),
    reset: () =>
      run(async () => {
        const { backgroundImageId, customImageId } = store.getState();
        const ids = [backgroundImageId, customImageId].filter((id): id is string => id !== null);
        store.getState().reset();
        const results = await Promise.allSettled(ids.map((id) => storage.remove(id)));
        const failure = results.find((result) => result.status === 'rejected');
        return failure ? resolveImageError(failure.reason) : null;
      }),
  };
}
