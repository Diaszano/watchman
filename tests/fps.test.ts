import { expect, test } from 'bun:test';
import { fpsLevel } from '../src/lib/fps';

test('fps levels: good from 55, ok from 30, low below', () => {
  expect(fpsLevel(60)).toBe('good');
  expect(fpsLevel(55)).toBe('good');
  expect(fpsLevel(54)).toBe('ok');
  expect(fpsLevel(30)).toBe('ok');
  expect(fpsLevel(29)).toBe('low');
  expect(fpsLevel(0)).toBe('low');
});
