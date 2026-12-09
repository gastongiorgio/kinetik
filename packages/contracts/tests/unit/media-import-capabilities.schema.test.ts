import { describe, expect, it } from 'vitest';

import { mediaImportCapabilitiesSchema } from '../../src/index.js';

describe('Media import capabilities', () => {
  it.each([1, 1_048_576, 536_870_912])(
    'accepts a valid configured limit of %s bytes',
    (maxImportBytes) => {
      expect(
        mediaImportCapabilitiesSchema.parse({
          maxImportBytes
        })
      ).toEqual({
        maxImportBytes
      });
    }
  );

  it.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, '536870912', null])(
    'rejects invalid limits %#',
    (maxImportBytes) => {
      expect(
        mediaImportCapabilitiesSchema.safeParse({
          maxImportBytes
        }).success
      ).toBe(false);
    }
  );

  it('rejects a missing import limit', () => {
    expect(mediaImportCapabilitiesSchema.safeParse({}).success).toBe(false);
  });

  it('rejects unexpected configuration fields', () => {
    expect(
      mediaImportCapabilitiesSchema.safeParse({
        maxImportBytes: 536_870_912,
        storageRoot: '/private'
      }).success
    ).toBe(false);
  });
});
