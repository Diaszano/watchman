import './helpers/dom';
import { afterEach, expect, mock, test } from 'bun:test';
import { bindShortcuts, type ShortcutHandlers } from '../src/scripts/shortcuts';

const makeHandlers = (): ShortcutHandlers => ({
  toggleFullscreen: mock(),
  togglePause: mock(),
  nextAnimation: mock(),
  prevAnimation: mock(),
  toggleSettings: mock(),
  toggleShortcuts: mock(),
  escape: mock(),
});

const press = (key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  window.dispatchEvent(event);
  return event;
};

let unbind: (() => void) | undefined;
const bind = (handlers: ShortcutHandlers, isEnabled?: () => boolean) => {
  unbind = bindShortcuts(handlers, isEnabled);
};
afterEach(() => {
  unbind?.();
  unbind = undefined;
});

test('calls escape when provided', () => {
  const handlers = makeHandlers();
  bind(handlers);
  press('Escape');
  expect(handlers.escape).toHaveBeenCalledTimes(1);
});

test('does nothing for Escape when the handler is absent', () => {
  const { escape: _escape, ...handlers } = makeHandlers();
  bind(handlers);
  press('Escape');
  Object.values(handlers).forEach((fn) => expect(fn).not.toHaveBeenCalled());
});

test('does not preventDefault on Escape so native fullscreen exit still runs', () => {
  bind(makeHandlers());
  expect(press('Escape').defaultPrevented).toBe(false);
});

test.each(['h', '?'])("toggles the shortcuts overlay via '%s'", (key) => {
  const handlers = makeHandlers();
  bind(handlers);
  press(key);
  expect(handlers.toggleShortcuts).toHaveBeenCalledTimes(1);
});

test('ignores Ctrl, Meta and Alt combinations', () => {
  const handlers = makeHandlers();
  bind(handlers);
  press('s', { ctrlKey: true });
  press('f', { metaKey: true });
  press('n', { altKey: true });
  expect(handlers.toggleSettings).not.toHaveBeenCalled();
  expect(handlers.toggleFullscreen).not.toHaveBeenCalled();
  expect(handlers.nextAnimation).not.toHaveBeenCalled();
});

test('allows Shift for ? and still pauses with Space', () => {
  const handlers = makeHandlers();
  bind(handlers);
  press('?', { shiftKey: true });
  expect(handlers.toggleShortcuts).toHaveBeenCalledTimes(1);
  press(' ');
  expect(handlers.togglePause).toHaveBeenCalledTimes(1);
});

test('ignores events with defaultPrevented, repeat, or isComposing', () => {
  const handlers = makeHandlers();
  bind(handlers);
  const prevented = new KeyboardEvent('keydown', { key: 'n', bubbles: true, cancelable: true });
  prevented.preventDefault();
  window.dispatchEvent(prevented);
  press('n', { repeat: true });
  press('n', { isComposing: true });
  expect(handlers.nextAnimation).not.toHaveBeenCalled();
});

test('ignores keys inside select, button, input, textarea, link, and contenteditable descendants', () => {
  const handlers = makeHandlers();
  bind(handlers);
  const container = document.createElement('div');
  document.body.appendChild(container);
  const editableParent = document.createElement('div');
  editableParent.setAttribute('contenteditable', 'true');
  const editableChild = document.createElement('span');
  editableParent.appendChild(editableChild);
  container.appendChild(editableParent);
  const elements = ['select', 'button', 'input', 'textarea', 'a'].map((tag) => {
    const el = document.createElement(tag);
    container.appendChild(el);
    return el;
  });

  for (const el of [...elements, editableChild]) {
    for (const key of [' ', 'n', 's']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      el.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
  }

  expect(handlers.togglePause).not.toHaveBeenCalled();
  expect(handlers.nextAnimation).not.toHaveBeenCalled();
  expect(handlers.toggleSettings).not.toHaveBeenCalled();
  container.remove();
});

test('suspends shortcuts while isEnabled returns false', () => {
  const handlers = makeHandlers();
  let enabled = false;
  bind(handlers, () => enabled);
  for (const key of [' ', 'n', 's', 'f']) press(key);
  expect(handlers.togglePause).not.toHaveBeenCalled();
  expect(handlers.nextAnimation).not.toHaveBeenCalled();
  expect(handlers.toggleSettings).not.toHaveBeenCalled();
  expect(handlers.toggleFullscreen).not.toHaveBeenCalled();
  enabled = true;
  press('n');
  expect(handlers.nextAnimation).toHaveBeenCalledTimes(1);
});

test('the unbind function removes the listener', () => {
  const handlers = makeHandlers();
  bindShortcuts(handlers)();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f' }));
  expect(handlers.toggleFullscreen).not.toHaveBeenCalled();
});
