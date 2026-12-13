import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettings, defaultSettings } from '@/stores/settingsStore';
import { useStoredImage } from '@/hooks/useStoredImage';
import { ScreensaverBackground } from './ScreensaverBackground';

vi.mock('@/hooks/useStoredImage', () => ({ useStoredImage: vi.fn() }));

describe('ScreensaverBackground', () => {
  beforeEach(() => {
    useSettings.setState(defaultSettings);
    vi.mocked(useStoredImage).mockReturnValue({ url: null });
  });

  it('renders the configured solid color', () => {
    useSettings.setState({ background: '#123456' });
    const { container } = render(<ScreensaverBackground />);

    expect(container.firstChild).toHaveStyle({ backgroundColor: '#123456' });
  });

  it('renders the exact CSS gradient when enabled', () => {
    useSettings.setState({
      background: '#111111',
      color: '#abcdef',
      gradientBackground: true,
    });
    const { container } = render(<ScreensaverBackground />);

    expect(container.firstChild).toHaveStyle({
      backgroundImage: 'linear-gradient(135deg, #111111, #abcdef)',
    });
  });

  it('renders a resolved stored image above the color or gradient choice', () => {
    useSettings.setState({ backgroundImageId: 'background-1', gradientBackground: true });
    vi.mocked(useStoredImage).mockReturnValue({ url: 'blob:background-1' });
    const { container } = render(<ScreensaverBackground />);

    const background = container.firstElementChild as HTMLDivElement;
    expect(useStoredImage).toHaveBeenCalledWith('background-1');
    expect(background).toHaveStyle({
      backgroundImage: 'url("blob:background-1")',
      backgroundSize: 'cover',
    });
    expect(background.style.backgroundPosition).toMatch(/^center(?: center)?$/);
  });

  it('applies negative 24px inset when antiBurnIn is active and normal inset-0 when disabled', () => {
    useSettings.setState({ antiBurnIn: true });
    const { container, rerender } = render(<ScreensaverBackground />);
    expect(container.firstChild).toHaveClass('-inset-6');

    useSettings.setState({ antiBurnIn: false });
    rerender(<ScreensaverBackground />);
    expect(container.firstChild).toHaveClass('inset-0');
    expect(container.firstChild).not.toHaveClass('-inset-6');
  });

  it('forwards ref to the background element', () => {
    const ref = { current: null };
    render(<ScreensaverBackground ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
  });
});
