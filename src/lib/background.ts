import type { Settings } from './types';

export interface BackgroundStyle {
  backgroundColor: string;
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
}

/** A stored image wins over the gradient, the gradient over the flat colour. */
export function backgroundStyle(
  settings: Pick<Settings, 'background' | 'color' | 'gradientBackground'>,
  imageUrl: string | null,
): BackgroundStyle {
  const none = {
    backgroundColor: '',
    backgroundImage: '',
    backgroundSize: '',
    backgroundPosition: '',
  };
  if (imageUrl) {
    return {
      ...none,
      backgroundImage: `url("${imageUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  if (settings.gradientBackground) {
    return {
      ...none,
      backgroundImage: `linear-gradient(135deg, ${settings.background}, ${settings.color})`,
    };
  }
  return { ...none, backgroundColor: settings.background };
}
