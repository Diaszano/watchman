import { animationIds } from '../lib/animations';
import { backgroundStyle } from '../lib/background';
import { fpsLevel } from '../lib/fps';
import type { Settings } from '../lib/types';
import { withBase } from '../lib/url';
import { createAnimationLoop } from './animation-loop';
import { bindDialog } from './dialog';
import { toggleFullscreen } from './fullscreen';
import { applyI18n } from './i18n-dom';
import { createIdleTimer } from './idle-timer';
import { initPage } from './page';
import { initSettingsPanel } from './settings-panel';
import { settings } from './settings-store';
import { bindShortcuts } from './shortcuts';
import { createStoredImage } from './stored-image';
import { createWakeLock, wakeLockSupported } from './wake-lock';

initPage();

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const root = $('.player');
const scene = $('[data-testid="screensaver-scene"]');
const background = $('[data-background]');
const canvas = $<HTMLCanvasElement>('canvas');
const fps = $('[data-fps]');
const fpsValue = $('[data-fps-value]');
const pausedBadge = $('[data-paused]');
const wakeNotice = $('[data-wake-notice]');
const toolbar = $('[role="toolbar"]');
const pauseButton = $<HTMLButtonElement>('[data-action="pause"]');
const label = $('[data-animation-label] [data-i18n]');

let logoUrl: string | null = null;
let backgroundUrl: string | null = null;
const applyBackground = () =>
  Object.assign(background.style, backgroundStyle(settings.getState(), backgroundUrl));
const logoImage = createStoredImage((url) => {
  logoUrl = url;
  loop.invalidate();
});
const backgroundImage = createStoredImage((url) => {
  backgroundUrl = url;
  applyBackground();
});

const loop = createAnimationLoop({
  canvas,
  background,
  store: settings,
  getCustomImageUrl: () => logoUrl,
  onFps: (value) => {
    fpsValue.textContent = String(value);
    fps.classList.remove('fps--good', 'fps--ok', 'fps--low');
    fps.classList.add(`fps--${fpsLevel(value)}`);
  },
});

const sync = (state: Settings, prev?: Settings) => {
  scene.style.filter = `brightness(${state.brightness})`;
  background.classList.toggle('player-background--drift', state.antiBurnIn);
  fps.hidden = !state.showFps;
  if (state.animationId !== prev?.animationId) {
    label.dataset.i18n = `anim.${state.animationId}`;
    applyI18n(label.parentElement!, state.lang);
  }
  if (state.customImageId !== prev?.customImageId) logoImage.setId(state.customImageId);
  if (state.backgroundImageId !== prev?.backgroundImageId) {
    backgroundImage.setId(state.backgroundImageId);
  }
  applyBackground();
};
settings.subscribe(sync);
sync(settings.getState());

// The React page kept the controls up while a dialog was open or the toolbar had the focus
let idle = false;
let toolbarFocused = false;
const settingsDialog = initSettingsPanel($<HTMLDialogElement>('#settings-panel'));
const shortcutsDialog = bindDialog($<HTMLDialogElement>('#shortcuts-dialog'));
const renderControls = () => {
  const shown = !idle || toolbarFocused || settingsDialog.isOpen || shortcutsDialog.isOpen;
  root.classList.toggle('player--idle', !shown);
  wakeNotice.hidden = wakeLockSupported || !shown;
};
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('close', renderControls);
}

const idleTimer = createIdleTimer(() => {
  idle = !toolbarFocused;
  renderControls();
});
const onActivity = () => {
  idle = false;
  renderControls();
  idleTimer.poke();
};
for (const type of ['mousemove', 'touchstart', 'keydown']) {
  window.addEventListener(type, onActivity);
}
toolbar.addEventListener('focusin', () => {
  toolbarFocused = true;
  onActivity();
});
toolbar.addEventListener('focusout', (event) => {
  if (toolbar.contains(event.relatedTarget as Node | null)) return;
  toolbarFocused = false;
  idleTimer.poke();
});
onActivity();

const wakeLock = createWakeLock();
let paused = false;
const togglePause = () => {
  paused = !paused;
  loop.setPaused(paused);
  wakeLock.setEnabled(!paused);
  pausedBadge.hidden = !paused;
  pauseButton.firstElementChild!.toggleAttribute('hidden', paused);
  pauseButton.querySelector('[data-play-icon]')!.toggleAttribute('hidden', !paused);
  const key = paused ? 'player.play' : 'player.pause';
  pauseButton.dataset.i18nAttr = `aria-label:${key};title:${key}`;
  applyI18n(toolbar, settings.getState().lang);
};
wakeLock.setEnabled(true);

const step = (dir: 1 | -1) => {
  const i = animationIds.indexOf(settings.getState().animationId);
  settings
    .getState()
    .set('animationId', animationIds[(i + dir + animationIds.length) % animationIds.length]!);
};
const toggleSettings = () => {
  shortcutsDialog.close();
  settingsDialog.toggle();
  renderControls();
};
const toggleShortcuts = () => {
  settingsDialog.close();
  shortcutsDialog.toggle();
  renderControls();
};
const home = () => location.assign(withBase('/'));

bindShortcuts(
  {
    toggleFullscreen: () => void toggleFullscreen(),
    togglePause,
    nextAnimation: () => step(1),
    prevAnimation: () => step(-1),
    toggleSettings,
    toggleShortcuts,
    // Dialogs close themselves on Escape; without them it leaves, unless in fullscreen
    escape: () => {
      if (!document.fullscreenElement) home();
    },
  },
  () => !settingsDialog.isOpen && !shortcutsDialog.isOpen,
);

const actions: Record<string, () => void> = {
  pause: togglePause,
  shortcuts: toggleShortcuts,
  settings: toggleSettings,
  fullscreen: () => void toggleFullscreen(),
  close: home,
};
for (const button of toolbar.querySelectorAll<HTMLButtonElement>('[data-action]')) {
  button.addEventListener('click', actions[button.dataset.action!]!);
}

window.addEventListener('pagehide', () => {
  loop.destroy();
  wakeLock.destroy();
  logoImage.destroy();
  backgroundImage.destroy();
  idleTimer.destroy();
});
// Back from the bfcache everything above is torn down, so start over
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
