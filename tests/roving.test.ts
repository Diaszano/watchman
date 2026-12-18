import { expect, test } from 'bun:test';
import { nextIndex } from '../src/lib/roving';

test('moves with wrap-around and jumps to the ends', () => {
  expect(nextIndex('ArrowRight', 0, 4)).toBe(1);
  expect(nextIndex('ArrowRight', 3, 4)).toBe(0);
  expect(nextIndex('ArrowLeft', 0, 4)).toBe(3);
  expect(nextIndex('Home', 2, 4)).toBe(0);
  expect(nextIndex('End', 1, 4)).toBe(3);
  expect(nextIndex('Enter', 1, 4)).toBeNull();
});
