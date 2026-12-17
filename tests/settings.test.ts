import { describe, expect, test } from 'bun:test';
import { defaultSettings, migrateSettings, sanitizeSettings } from '../src/lib/settings';

describe('migrateSettings', () => {
  test('removes legacy Data URLs while preserving scalar settings', () => {
    const migrated = migrateSettings(
      {
        ...defaultSettings,
        animationId: 'matrix',
        speed: 2,
        backgroundImage: 'data:image/png;base64,abc',
        customImage: 'data:image/jpeg;base64,def',
      },
      1,
    );

    expect(migrated).toMatchObject({
      animationId: 'matrix',
      speed: 2,
      backgroundImageId: null,
      customImageId: null,
    });
    expect(migrated).not.toHaveProperty('backgroundImage');
    expect(migrated).not.toHaveProperty('customImage');
    expect(JSON.stringify(migrated)).not.toContain('data:image');
  });

  test('migrates a v1 payload: drops inline images, keeps the scalar settings', () => {
    const migrated = migrateSettings(
      { speed: 2, lang: 'pt', backgroundImage: 'data:image/png;base64,AAAA', customImage: 'x' },
      1,
    );
    expect(migrated.speed).toBe(2);
    expect(migrated.lang).toBe('pt');
    expect(migrated.backgroundImageId).toBeNull();
    expect(migrated.customImageId).toBeNull();
    expect(migrated).not.toHaveProperty('backgroundImage');
  });
});

describe('sanitizeSettings', () => {
  test('returns default settings when given null, array, primitive, or empty object', () => {
    expect(sanitizeSettings(null)).toEqual(defaultSettings);
    expect(sanitizeSettings(undefined)).toEqual(defaultSettings);
    expect(sanitizeSettings([])).toEqual(defaultSettings);
    expect(sanitizeSettings('string')).toEqual(defaultSettings);
    expect(sanitizeSettings(42)).toEqual(defaultSettings);
    expect(sanitizeSettings({})).toEqual(defaultSettings);
  });

  test('uses the given defaults for invalid fields', () => {
    const defaults = { ...defaultSettings, lang: 'pt' as const };
    expect(sanitizeSettings({ lang: 'fr', speed: 99 }, defaults).lang).toBe('pt');
    expect(sanitizeSettings(null, defaults).lang).toBe('pt');
  });

  test('falls back to default for out-of-bounds or non-finite numbers', () => {
    const sanitized = sanitizeSettings({
      speed: 10,
      count: 5,
      size: 300,
      opacity: 2,
      brightness: 0.1,
      autoSwitch: -5,
      fpsLimit: 45,
    });

    expect(sanitized.speed).toBe(defaultSettings.speed);
    expect(sanitized.count).toBe(defaultSettings.count);
    expect(sanitized.size).toBe(defaultSettings.size);
    expect(sanitized.opacity).toBe(defaultSettings.opacity);
    expect(sanitized.brightness).toBe(defaultSettings.brightness);
    expect(sanitized.autoSwitch).toBe(defaultSettings.autoSwitch);
    expect(sanitized.fpsLimit).toBe(defaultSettings.fpsLimit);
  });

  test('preserves valid bounded values', () => {
    const sanitized = sanitizeSettings({
      speed: 2.5,
      count: 500,
      size: 80,
      opacity: 0.5,
      brightness: 0.7,
      autoSwitch: 60,
      fpsLimit: 120,
    });

    expect(sanitized.speed).toBe(2.5);
    expect(sanitized.count).toBe(500);
    expect(sanitized.size).toBe(80);
    expect(sanitized.opacity).toBe(0.5);
    expect(sanitized.brightness).toBe(0.7);
    expect(sanitized.autoSwitch).toBe(60);
    expect(sanitized.fpsLimit).toBe(120);
  });

  test('validates colors, enums, booleans and animationId', () => {
    const invalid = sanitizeSettings({
      animationId: 'non-existent',
      color: 'blue',
      background: '#123',
      gradientBackground: 'true',
      theme: 'neon',
      playlistMode: 'shuffle',
      lang: 'de',
      showFps: 1,
      antiBurnIn: null,
    });

    expect(invalid.animationId).toBe('dvd');
    expect(invalid.color).toBe(defaultSettings.color);
    expect(invalid.background).toBe(defaultSettings.background);
    expect(invalid.gradientBackground).toBe(defaultSettings.gradientBackground);
    expect(invalid.theme).toBe(defaultSettings.theme);
    expect(invalid.playlistMode).toBe(defaultSettings.playlistMode);
    expect(invalid.lang).toBe(defaultSettings.lang);
    expect(invalid.showFps).toBe(defaultSettings.showFps);
    expect(invalid.antiBurnIn).toBe(defaultSettings.antiBurnIn);
  });

  test('filters and deduplicates playlist, discarding non-array and invalid IDs', () => {
    expect(sanitizeSettings({ playlist: null }).playlist).toEqual([]);
    expect(sanitizeSettings({ playlist: 'dvd' }).playlist).toEqual([]);
    expect(
      sanitizeSettings({ playlist: ['dvd', 'matrix', 'invalid', 'dvd', 'neon'] }).playlist,
    ).toEqual(['dvd', 'matrix', 'neon']);
  });

  test('sanitizes image IDs and custom text', () => {
    const sanitized = sanitizeSettings({
      customText: 12345,
      backgroundImageId: '',
      customImageId: 'valid-id-123',
    });

    expect(sanitized.customText).toBe(defaultSettings.customText);
    expect(sanitized.backgroundImageId).toBeNull();
    expect(sanitized.customImageId).toBe('valid-id-123');
  });

  test('drops extra fields and actions', () => {
    const sanitized = sanitizeSettings({
      maliciousField: 'exploit',
      set: () => 'override',
      reset: () => 'override',
      speed: 1.5,
    }) as unknown as Record<string, unknown>;

    expect(sanitized).not.toHaveProperty('maliciousField');
    expect(sanitized).not.toHaveProperty('set');
    expect(sanitized).not.toHaveProperty('reset');
    expect(sanitized.speed).toBe(1.5);
  });
});
