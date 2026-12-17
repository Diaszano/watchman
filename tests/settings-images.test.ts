import { expect, mock, test } from 'bun:test';
import { createImageActions, type ImageState } from '../src/scripts/settings-images';
import { createSettingsStore } from '../src/scripts/settings-store';
import { memoryStorage } from './helpers/storage';

function setup() {
  const store = createSettingsStore(memoryStorage());
  const calls: string[] = [];
  const storage = {
    save: mock(async (_file: File) => {
      calls.push('save');
      return 'new-id';
    }),
    remove: mock(async (id: string) => {
      calls.push(`remove:${id}`);
    }),
  };
  const states: ImageState[] = [];
  const actions = createImageActions(store, storage, (state) => states.push(state));
  store.subscribe((state, prev) => {
    if (state.backgroundImageId !== prev.backgroundImageId) {
      calls.push(`set:${state.backgroundImageId}`);
    }
  });
  return { store, storage, states, actions, calls };
}

const file = new File(['x'], 'a.png', { type: 'image/png' });
const last = (states: ImageState[]) => states.at(-1)!;

test('saves the new image, points the setting at it, then removes the old one', async () => {
  const { store, actions, calls } = setup();
  store.getState().set('backgroundImageId', 'old-id');
  calls.length = 0;
  await actions.replace('backgroundImageId', file);
  expect(calls).toEqual(['save', 'set:new-id', 'remove:old-id']);
});

test('a failed cleanup of the old image is not reported as an error', async () => {
  const { store, storage, states, actions } = setup();
  store.getState().set('backgroundImageId', 'old-id');
  storage.remove.mockImplementation(async () => {
    throw new Error('boom');
  });
  await actions.replace('backgroundImageId', file);
  expect(last(states).errorKey).toBeNull();
  expect(store.getState().backgroundImageId).toBe('new-id');
});

test('maps validation errors to their i18n key and keeps the old image', async () => {
  for (const key of ['image.invalid', 'image.tooLarge', 'image.dimensions']) {
    const { store, storage, states, actions } = setup();
    store.getState().set('customImageId', 'old-id');
    storage.save.mockImplementation(async () => {
      throw new Error(key);
    });
    await actions.replace('customImageId', file);
    expect(last(states).errorKey).toBe(key);
    expect(store.getState().customImageId).toBe('old-id');
    expect(storage.remove).not.toHaveBeenCalled();
  }
  const { storage, states, actions } = setup();
  storage.save.mockImplementation(async () => {
    throw new Error('QuotaExceededError: raw details');
  });
  await actions.replace('customImageId', file);
  expect(last(states).errorKey).toBe('settings.imageSaveFailed');
});

test('ignores a second call while one is running', async () => {
  const { storage, actions } = setup();
  const first = actions.replace('backgroundImageId', file);
  const second = actions.replace('backgroundImageId', file);
  const third = actions.clear('backgroundImageId');
  const fourth = actions.reset();
  await Promise.all([first, second, third, fourth]);
  expect(storage.save).toHaveBeenCalledTimes(1);
  expect(storage.remove).not.toHaveBeenCalled();
});

test('reports busy before and idle after, also when it fails', async () => {
  const { storage, states, actions } = setup();
  await actions.replace('backgroundImageId', file);
  expect(states).toEqual([
    { busy: true, errorKey: null },
    { busy: false, errorKey: null },
  ]);
  states.length = 0;
  storage.save.mockImplementation(async () => {
    throw new Error('image.invalid');
  });
  await actions.replace('backgroundImageId', file);
  expect(states[0]).toEqual({ busy: true, errorKey: null });
  expect(last(states)).toEqual({ busy: false, errorKey: 'image.invalid' });
});

test('a later success clears an earlier error', async () => {
  const { store, storage, states, actions } = setup();
  storage.save.mockImplementation(async () => {
    throw new Error('image.invalid');
  });
  await actions.replace('backgroundImageId', file);
  expect(last(states).errorKey).toBe('image.invalid');
  store.getState().set('backgroundImageId', 'old-id');
  await actions.clear('backgroundImageId');
  expect(last(states)).toEqual({ busy: false, errorKey: null });
});

test('clear resets the setting first and then removes the blob', async () => {
  const { store, actions, calls, storage } = setup();
  store.getState().set('backgroundImageId', 'old-id');
  calls.length = 0;
  await actions.clear('backgroundImageId');
  expect(calls).toEqual(['set:null', 'remove:old-id']);
  storage.remove.mockClear();
  await actions.clear('backgroundImageId');
  expect(storage.remove).not.toHaveBeenCalled();
});

test('reset restores the defaults and removes both images', async () => {
  const { store, storage, states, actions } = setup();
  store.getState().set('speed', 2);
  store.getState().set('backgroundImageId', 'bg-id');
  store.getState().set('customImageId', 'logo-id');
  storage.remove.mockImplementation(async (id: string) => {
    if (id === 'bg-id') throw new Error('boom');
  });
  await actions.reset();
  expect(store.getState().speed).toBe(1);
  expect(store.getState().backgroundImageId).toBeNull();
  expect(store.getState().customImageId).toBeNull();
  expect(storage.remove.mock.calls.map(([id]) => id).sort()).toEqual(['bg-id', 'logo-id']);
  expect(last(states)).toEqual({ busy: false, errorKey: 'settings.imageSaveFailed' });
});
