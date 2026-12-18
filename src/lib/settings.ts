import type {
  ColorPaletteId,
  ColorPaletteStops,
  Lang,
  PlaylistMode,
  Settings,
  Theme,
} from './types';
import { detectLanguage } from './i18n';
import { animationIds } from './animations';
import { COLOR_PALETTES, DEFAULT_COLOR_PALETTE } from './animations/colorPalettes';

export const defaultSettings: Settings = {
  animationId: 'dvd',
  speed: 1,
  count: 200,
  size: 40,
  color: '#ffffff',
  background: '#000000',
  gradientBackground: false,
  opacity: 1,
  brightness: 1,
  fpsLimit: 60,
  theme: 'system',
  lang: detectLanguage(),
  showFps: false,
  antiBurnIn: true,
  autoSwitch: 0,
  playlist: [],
  playlistMode: 'sequential',
  customText: 'Watchman',
  backgroundImageId: null,
  customImageId: null,
  colorPaletteId: 'watchman',
  customColorPalette: [...DEFAULT_COLOR_PALETTE],
};

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

function isValidHex(val: unknown): val is string {
  return typeof val === 'string' && HEX_COLOR_REGEX.test(val);
}

export function sanitizeSettings(value: unknown, defaults: Settings = defaultSettings): Settings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ...defaults, playlist: [...defaults.playlist] };
  }

  const raw = value as Record<string, unknown>;
  const validAnimationIds: readonly string[] = animationIds;

  const animationId =
    typeof raw.animationId === 'string' && validAnimationIds.includes(raw.animationId)
      ? raw.animationId
      : 'dvd';

  const speed =
    typeof raw.speed === 'number' &&
    Number.isFinite(raw.speed) &&
    raw.speed >= 0.1 &&
    raw.speed <= 3
      ? raw.speed
      : defaults.speed;

  const count =
    typeof raw.count === 'number' &&
    Number.isInteger(raw.count) &&
    raw.count >= 10 &&
    raw.count <= 1000
      ? raw.count
      : defaults.count;

  const size =
    typeof raw.size === 'number' && Number.isFinite(raw.size) && raw.size >= 5 && raw.size <= 200
      ? raw.size
      : defaults.size;

  const color = isValidHex(raw.color) ? raw.color.toLowerCase() : defaults.color;

  const background = isValidHex(raw.background)
    ? raw.background.toLowerCase()
    : defaults.background;

  const gradientBackground =
    typeof raw.gradientBackground === 'boolean'
      ? raw.gradientBackground
      : defaults.gradientBackground;

  const opacity =
    typeof raw.opacity === 'number' &&
    Number.isFinite(raw.opacity) &&
    raw.opacity >= 0.1 &&
    raw.opacity <= 1
      ? raw.opacity
      : defaults.opacity;

  const brightness =
    typeof raw.brightness === 'number' &&
    Number.isFinite(raw.brightness) &&
    raw.brightness >= 0.2 &&
    raw.brightness <= 1
      ? raw.brightness
      : defaults.brightness;

  const fpsLimit =
    raw.fpsLimit === 0 || raw.fpsLimit === 30 || raw.fpsLimit === 60 || raw.fpsLimit === 120
      ? raw.fpsLimit
      : defaults.fpsLimit;

  const theme: Theme =
    raw.theme === 'light' || raw.theme === 'dark' || raw.theme === 'system'
      ? raw.theme
      : defaults.theme;

  const lang: Lang = raw.lang === 'en' || raw.lang === 'pt' ? raw.lang : defaults.lang;

  const showFps = typeof raw.showFps === 'boolean' ? raw.showFps : defaults.showFps;

  const antiBurnIn = typeof raw.antiBurnIn === 'boolean' ? raw.antiBurnIn : defaults.antiBurnIn;

  const autoSwitch =
    typeof raw.autoSwitch === 'number' &&
    Number.isFinite(raw.autoSwitch) &&
    raw.autoSwitch >= 0 &&
    raw.autoSwitch <= 120
      ? raw.autoSwitch
      : defaults.autoSwitch;

  const playlist: string[] = Array.isArray(raw.playlist)
    ? Array.from(
        new Set(
          raw.playlist.filter(
            (id): id is string => typeof id === 'string' && validAnimationIds.includes(id),
          ),
        ),
      )
    : [];

  const playlistMode: PlaylistMode =
    raw.playlistMode === 'sequential' || raw.playlistMode === 'random'
      ? raw.playlistMode
      : defaults.playlistMode;

  const customText = typeof raw.customText === 'string' ? raw.customText : defaults.customText;

  const backgroundImageId =
    typeof raw.backgroundImageId === 'string' && raw.backgroundImageId.trim().length > 0
      ? raw.backgroundImageId
      : null;

  const customImageId =
    typeof raw.customImageId === 'string' && raw.customImageId.trim().length > 0
      ? raw.customImageId
      : null;

  const paletteIds = [...Object.keys(COLOR_PALETTES), 'custom'] as ColorPaletteId[];
  const colorPaletteId = paletteIds.includes(raw.colorPaletteId as ColorPaletteId)
    ? (raw.colorPaletteId as ColorPaletteId)
    : defaults.colorPaletteId;
  const customColorPalette: ColorPaletteStops =
    Array.isArray(raw.customColorPalette) &&
    raw.customColorPalette.length === 4 &&
    raw.customColorPalette.every(isValidHex)
      ? (raw.customColorPalette.map((color) => color.toLowerCase()) as ColorPaletteStops)
      : [...DEFAULT_COLOR_PALETTE];

  return {
    animationId,
    speed,
    count,
    size,
    color,
    background,
    gradientBackground,
    opacity,
    brightness,
    fpsLimit,
    theme,
    lang,
    showFps,
    antiBurnIn,
    autoSwitch,
    playlist,
    playlistMode,
    customText,
    backgroundImageId,
    customImageId,
    colorPaletteId,
    customColorPalette,
  };
}

export function migrateSettings(
  persistedState: unknown,
  version: number,
  defaults: Settings = defaultSettings,
): Settings {
  if (!persistedState || typeof persistedState !== 'object') {
    return { ...defaults, playlist: [...defaults.playlist] };
  }

  const legacy = persistedState as Record<string, unknown>;

  if (version < 2) {
    const {
      backgroundImage: _backgroundImage,
      customImage: _customImage,
      ...scalarSettings
    } = legacy;
    void _backgroundImage;
    void _customImage;
    return sanitizeSettings(
      { ...scalarSettings, backgroundImageId: null, customImageId: null },
      defaults,
    );
  }

  return sanitizeSettings(legacy, defaults);
}
