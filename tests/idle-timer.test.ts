import { afterEach, beforeEach, expect, jest, mock, test } from 'bun:test';
import { createIdleTimer } from '../src/scripts/idle-timer';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('fires once after the delay, and poke restarts it', () => {
  const onIdle = mock();
  const timer = createIdleTimer(onIdle, 3000);
  timer.poke();
  jest.advanceTimersByTime(2999);
  timer.poke();
  jest.advanceTimersByTime(2999);
  expect(onIdle).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(onIdle).toHaveBeenCalledTimes(1);
});

test('destroy cancels a pending countdown', () => {
  const onIdle = mock();
  const timer = createIdleTimer(onIdle);
  timer.poke();
  timer.destroy();
  jest.advanceTimersByTime(5000);
  expect(onIdle).not.toHaveBeenCalled();
});
