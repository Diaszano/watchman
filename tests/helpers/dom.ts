import { GlobalRegistrator } from '@happy-dom/global-registrator';
import 'fake-indexeddb/auto';

// Imported by the test files that need a DOM. Not a bunfig preload: the Playwright run must
// keep Bun's own fetch and timers.
if (!GlobalRegistrator.isRegistered) GlobalRegistrator.register();

// happy-dom may lack the modal API; polyfill only what is missing
const dialogProto = HTMLDialogElement.prototype;
if (!dialogProto.showModal) {
  dialogProto.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
}
if (!dialogProto.close) {
  dialogProto.close = function (this: HTMLDialogElement) {
    this.open = false;
  };
}
