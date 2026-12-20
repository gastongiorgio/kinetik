import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

let restoreMediaLoad: (() => void) | undefined;

beforeEach(() => {
  // JSDOM no implementa la carga multimedia nativa.
  if (typeof HTMLMediaElement !== 'undefined') {
    const load = vi
      .spyOn(HTMLMediaElement.prototype, 'load')
      .mockImplementation(() => undefined);

    restoreMediaLoad = () => load.mockRestore();
  }
});

afterEach(() => {
  cleanup();
  restoreMediaLoad?.();
  restoreMediaLoad = undefined;
});
