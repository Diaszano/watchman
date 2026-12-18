import { expect, test } from 'bun:test';
import { backgroundStyle } from '../src/lib/background';

const s = { background: '#000000', color: '#ffffff', gradientBackground: true };

test('image wins over gradient, gradient over flat colour', () => {
  expect(backgroundStyle(s, 'blob:x')).toEqual({
    backgroundColor: '',
    backgroundImage: 'url("blob:x")',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  });
  expect(backgroundStyle(s, null).backgroundImage).toBe(
    'linear-gradient(135deg, #000000, #ffffff)',
  );
  expect(backgroundStyle({ ...s, gradientBackground: false }, null)).toEqual({
    backgroundColor: '#000000',
    backgroundImage: '',
    backgroundSize: '',
    backgroundPosition: '',
  });
});

test('the configured solid colour is used as is', () => {
  const style = backgroundStyle({ ...s, background: '#123456', gradientBackground: false }, null);
  expect(style.backgroundColor).toBe('#123456');
});

test('the gradient clears the other properties', () => {
  expect(backgroundStyle(s, null)).toEqual({
    backgroundColor: '',
    backgroundImage: 'linear-gradient(135deg, #000000, #ffffff)',
    backgroundSize: '',
    backgroundPosition: '',
  });
});
