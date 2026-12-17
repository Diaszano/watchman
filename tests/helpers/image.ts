const original = Object.getOwnPropertyDescriptor(globalThis, 'Image');

export const stubImage = (ctor: unknown) =>
  Object.defineProperty(globalThis, 'Image', { value: ctor, configurable: true, writable: true });

export const restoreImage = () => {
  if (original) Object.defineProperty(globalThis, 'Image', original);
};
