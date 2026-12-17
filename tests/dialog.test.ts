import { expect, mock, test } from 'bun:test';
import './helpers/dom';
import { bindDialog } from '../src/scripts/dialog';

function mount() {
  document.body.innerHTML =
    '<button id="opener">open</button><dialog><button data-dialog-close>x</button></dialog>';
  return {
    dialog: document.querySelector('dialog')!,
    opener: document.querySelector<HTMLButtonElement>('#opener')!,
    closer: document.querySelector<HTMLButtonElement>('[data-dialog-close]')!,
  };
}

test('opens as a modal and returns focus to the opener on close', () => {
  const { dialog, opener } = mount();
  opener.focus();
  const controller = bindDialog(dialog);
  controller.open();
  expect(dialog.open).toBe(true);
  expect(controller.isOpen).toBe(true);
  controller.close();
  expect(dialog.open).toBe(false);
  expect(document.activeElement).toBe(opener);
});

test('Escape closes it without reaching the page shortcuts', () => {
  const { dialog } = mount();
  const onWindowKey = mock();
  window.addEventListener('keydown', onWindowKey);
  const controller = bindDialog(dialog);
  controller.open();
  dialog.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
  );
  window.removeEventListener('keydown', onWindowKey);
  expect(controller.isOpen).toBe(false);
  expect(onWindowKey).not.toHaveBeenCalled();
});

test('the cancel event closes it', () => {
  const { dialog } = mount();
  const controller = bindDialog(dialog);
  controller.open();
  dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
  expect(controller.isOpen).toBe(false);
});

test('a click on the backdrop closes it, a click inside does not', () => {
  const { dialog } = mount();
  dialog.getBoundingClientRect = () => ({ top: 10, left: 10, width: 100, height: 100 }) as DOMRect;
  const controller = bindDialog(dialog);
  controller.open();
  dialog.dispatchEvent(new MouseEvent('click', { clientX: 50, clientY: 50, bubbles: true }));
  expect(controller.isOpen).toBe(true);
  dialog.dispatchEvent(new MouseEvent('click', { clientX: 500, clientY: 500, bubbles: true }));
  expect(controller.isOpen).toBe(false);
});

test('the close button closes it', () => {
  const { dialog, closer } = mount();
  const controller = bindDialog(dialog);
  controller.open();
  closer.click();
  expect(controller.isOpen).toBe(false);
});

test('toggle and onChange follow the state', () => {
  const { dialog } = mount();
  const onChange = mock();
  const controller = bindDialog(dialog, onChange);
  controller.toggle();
  controller.toggle();
  expect(onChange.mock.calls).toEqual([[true], [false]]);
});

test('does not move focus when the opener left the document', () => {
  const { dialog, opener, closer } = mount();
  opener.focus();
  const controller = bindDialog(dialog);
  controller.open();
  closer.focus();
  opener.remove();
  controller.close();
  expect(document.activeElement).toBe(closer);
});
