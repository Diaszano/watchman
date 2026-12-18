import './helpers/dom';
import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test';
import { imageStorage } from '../src/scripts/image-storage';
import { createStoredImage } from '../src/scripts/stored-image';

const realCreate = URL.createObjectURL;
const realRevoke = URL.revokeObjectURL;
let revokeObjectURL: ReturnType<typeof mock>;
let n: number;

const waitFor = async (condition: () => boolean) => {
  for (let i = 0; i < 100 && !condition(); i++) await new Promise((r) => setTimeout(r, 5));
  expect(condition()).toBe(true);
};

beforeEach(() => {
  n = 0;
  revokeObjectURL = mock();
  Object.defineProperty(URL, 'createObjectURL', {
    value: () => `blob:${['first', 'second', 'third'][n++]}`,
    configurable: true,
  });
  Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });
});

afterEach(() => {
  mock.restore();
  Object.defineProperty(URL, 'createObjectURL', { value: realCreate, configurable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: realRevoke, configurable: true });
});

const stubGet = () =>
  spyOn(imageStorage, 'get').mockImplementation(
    async (id) => new Blob([id], { type: 'image/png' }),
  );

test('emits the object URL of the stored image and revokes it on destroy', async () => {
  stubGet();
  const urls: (string | null)[] = [];
  const image = createStoredImage((url) => urls.push(url));
  image.setId('a');
  await waitFor(() => urls.length === 1);
  expect(urls).toEqual(['blob:first']);
  image.destroy();
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:first');
});

test('revokes the previous URL when the id changes and emits null when cleared', async () => {
  stubGet();
  const urls: (string | null)[] = [];
  const image = createStoredImage((url) => urls.push(url));
  image.setId('a');
  await waitFor(() => urls.length === 1);
  image.setId('b');
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:first');
  await waitFor(() => urls.at(-1) === 'blob:second');
  image.setId(null);
  expect(revokeObjectURL).toHaveBeenCalledWith('blob:second');
  expect(urls.at(-1)).toBeNull();
  // The old URL is never shown while its replacement loads.
  expect(urls).toEqual(['blob:first', null, 'blob:second', null]);
});

test('ignores a load that finishes after the id changed or after destroy', async () => {
  const pending: ((blob: Blob | null) => void)[] = [];
  spyOn(imageStorage, 'get').mockImplementation(
    () => new Promise((resolve) => pending.push(resolve)),
  );
  const urls: (string | null)[] = [];
  const image = createStoredImage((url) => urls.push(url));

  image.setId('a');
  image.setId(null);
  pending[0]?.(new Blob(['a']));
  await new Promise((r) => setTimeout(r, 10));
  expect(urls).toEqual([null]);
  expect(n).toBe(0);

  image.setId('b');
  image.destroy();
  pending[1]?.(new Blob(['b']));
  await new Promise((r) => setTimeout(r, 10));
  expect(urls).toEqual([null]);
  expect(n).toBe(0);
});

test('emits null when loading fails', async () => {
  spyOn(imageStorage, 'get').mockRejectedValue(new Error('storage failure'));
  const urls: (string | null)[] = [];
  createStoredImage((url) => urls.push(url)).setId('x');
  await waitFor(() => urls.length === 1);
  expect(urls).toEqual([null]);
});
