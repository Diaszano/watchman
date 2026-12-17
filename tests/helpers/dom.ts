import { GlobalRegistrator } from '@happy-dom/global-registrator';
import 'fake-indexeddb/auto';

// Imported by the test files that need a DOM. Not a bunfig preload: the Playwright run must
// keep Bun's own fetch and timers.
if (!GlobalRegistrator.isRegistered) GlobalRegistrator.register();
