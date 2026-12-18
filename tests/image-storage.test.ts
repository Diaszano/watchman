import './helpers/dom';
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';
import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test';
import { imageStorage } from '../src/scripts/image-storage';

// Minimal 1x1 valid PNG
const VALID_1X1_PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const validImageFile = (name = 'valid.png'): File =>
  new NodeFile([VALID_1X1_PNG_BYTES], name, { type: 'image/png' }) as unknown as File;

const realDecode = HTMLImageElement.prototype.decode;
let dims = { width: 1, height: 1, failDecode: false };
let revoke: ReturnType<typeof mock>;
const realCreate = URL.createObjectURL;
const realRevoke = URL.revokeObjectURL;

beforeEach(() => {
  dims = { width: 1, height: 1, failDecode: false };
  HTMLImageElement.prototype.decode = mock(function (this: HTMLImageElement) {
    if (dims.failDecode) return Promise.reject(new Error('Decode error'));
    Object.defineProperty(this, 'naturalWidth', { value: dims.width, configurable: true });
    Object.defineProperty(this, 'naturalHeight', { value: dims.height, configurable: true });
    return Promise.resolve();
  });
  revoke = mock();
  Object.defineProperty(URL, 'createObjectURL', { value: () => 'blob:test', configurable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: revoke, configurable: true });
});

afterEach(() => {
  mock.restore();
  HTMLImageElement.prototype.decode = realDecode;
  Object.defineProperty(URL, 'createObjectURL', { value: realCreate, configurable: true });
  Object.defineProperty(URL, 'revokeObjectURL', { value: realRevoke, configurable: true });
});

test('indexedDB is still the fake after happy-dom registered', () => {
  expect(String(globalThis.indexedDB.constructor.name)).toBe('FDBFactory');
});

describe('imageStorage', () => {
  test('round-trips a Blob without converting it to a Data URL', async () => {
    const id = await imageStorage.save(validImageFile('pixel.png'));
    const blob = await imageStorage.get(id);

    expect(typeof id).toBe('string');
    expect(blob).toBeInstanceOf(NodeBlob);
    expect(blob?.type).toBe('image/png');
  });

  test('returns null for an unknown ID', async () => {
    expect(await imageStorage.get('missing-image')).toBeNull();
  });

  test('keeps the old image until its replacement has been saved', async () => {
    const oldId = await imageStorage.save(validImageFile('old.png'));
    const newId = await imageStorage.save(validImageFile('new.png'));

    expect(await imageStorage.get(oldId)).toBeInstanceOf(NodeBlob);
    expect(await imageStorage.get(newId)).toBeInstanceOf(NodeBlob);

    await imageStorage.remove(oldId);

    expect(await imageStorage.get(oldId)).toBeNull();
    expect(await imageStorage.get(newId)).toBeInstanceOf(NodeBlob);
  });

  test('surfaces a rejected transaction as an Error', async () => {
    const original = IDBDatabase.prototype.transaction;
    spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(function (
      this: IDBDatabase,
      ...args: Parameters<IDBDatabase['transaction']>
    ) {
      const transaction = original.apply(this, args);
      queueMicrotask(() => transaction.abort());
      return transaction;
    });

    await expect(imageStorage.save(validImageFile('pixel.png'))).rejects.toBeInstanceOf(Error);
  });

  test('retries opening IndexedDB after an opening failure', async () => {
    // The open promise is cached per module, so this must be the first open of the module
    // after a failure: fail once, then fall through to the real implementation.
    const originalOpen = indexedDB.open.bind(indexedDB);
    const open = spyOn(indexedDB, 'open');
    open.mockImplementationOnce(() => {
      const request = {} as IDBOpenDBRequest;
      queueMicrotask(() => {
        Object.defineProperty(request, 'error', { value: new Error('Open failed') });
        request.onerror?.(new Event('error'));
      });
      return request;
    });
    open.mockImplementation((...args) => originalOpen(...args));

    // Earlier tests already opened (and cached) the database; reload the module for a fresh state.
    const fresh = await import(`../src/scripts/image-storage?retry=${Date.now()}`);
    const isolated = fresh.imageStorage as typeof imageStorage;

    await expect(isolated.get('first-attempt')).rejects.toThrow('Open failed');
    expect(await isolated.get('second-attempt')).toBeNull();
    expect(open).toHaveBeenCalledTimes(2);
  });

  describe('validation limits and error recovery', () => {
    test('rejects files larger than 5 MiB without creating a temporary URL', async () => {
      const largeFile = new NodeFile([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.png', {
        type: 'image/png',
      }) as unknown as File;

      await expect(imageStorage.save(largeFile)).rejects.toThrow('image.tooLarge');
      expect(revoke).not.toHaveBeenCalled();
    });

    test('rejects non-image MIME types', async () => {
      const textFile = new NodeFile(['text content'], 'file.txt', {
        type: 'text/plain',
      }) as unknown as File;

      await expect(imageStorage.save(textFile)).rejects.toThrow('image.invalid');
    });

    test('rejects decode failures and revokes the temporary URL', async () => {
      dims.failDecode = true;

      await expect(imageStorage.save(validImageFile('corrupt.png'))).rejects.toThrow(
        'image.invalid',
      );
      expect(revoke).toHaveBeenCalledTimes(1);
    });

    test('rejects images with zero dimensions and revokes the temporary URL', async () => {
      dims.width = 0;
      dims.height = 0;

      await expect(imageStorage.save(validImageFile('zero.png'))).rejects.toThrow('image.invalid');
      expect(revoke).toHaveBeenCalledTimes(1);
    });

    test('rejects images exceeding 8192 px on any side', async () => {
      dims.width = 8193;
      dims.height = 100;

      await expect(imageStorage.save(validImageFile('wide.png'))).rejects.toThrow(
        'image.dimensions',
      );
      expect(revoke).toHaveBeenCalledTimes(1);
    });

    test('rejects images exceeding 16.777.216 total pixels (e.g. 4096x4097)', async () => {
      dims.width = 4096;
      dims.height = 4097;

      await expect(imageStorage.save(validImageFile('too-many-pixels.png'))).rejects.toThrow(
        'image.dimensions',
      );
      expect(revoke).toHaveBeenCalledTimes(1);
    });

    test('accepts images at exact boundary limits (8192x2048)', async () => {
      dims.width = 8192;
      dims.height = 2048; // exactly 16,777,216 pixels

      const id = await imageStorage.save(validImageFile('boundary.png'));
      expect(id).toBeDefined();
      expect(revoke).toHaveBeenCalledTimes(1);
      expect(await imageStorage.get(id)).not.toBeNull();
    });

    test('recovers successfully after a validation error', async () => {
      dims.failDecode = true;
      await expect(imageStorage.save(validImageFile('bad.png'))).rejects.toThrow('image.invalid');

      dims = { width: 100, height: 100, failDecode: false };
      const validId = await imageStorage.save(validImageFile('good.png'));
      expect(await imageStorage.get(validId)).not.toBeNull();
    });
  });
});
