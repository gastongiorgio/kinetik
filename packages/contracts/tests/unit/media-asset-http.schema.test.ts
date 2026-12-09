import { describe, expect, it } from 'vitest';

import {
  mediaAssetUploadMetadataSchema,
  mediaAssetDeletionConfirmationSchema,
  mediaAssetDeletionImpactSchema,
  mediaDraftReferenceSchema
} from '../../src/resources/media-asset-http.schema.js';

const assetId = '550e8400-e29b-41d4-a716-446655440001';

const fileId = '550e8400-e29b-41d4-a716-446655440002';

const projectId = '550e8400-e29b-41d4-a716-446655440003';

const productionId = '550e8400-e29b-41d4-a716-446655440004';

const confirmationToken = 'ab'.repeat(32);

const upload = {
  name: 'Música motivacional',
  originalFileName: 'Música de presentación.mp3',
  scope: {
    type: 'GLOBAL'
  }
};

const reference = {
  projectId,
  productionId,
  productionName: 'Reel educativo',
  revision: 1
};

const impact = {
  assetId,
  fileId,
  drafts: [reference],
  confirmationToken
};

describe('mediaAssetUploadMetadataSchema', () => {
  it('accepts upload metadata with a Unicode file name', () => {
    expect(mediaAssetUploadMetadataSchema.parse(upload)).toEqual(upload);
  });

  it.each([
    { originalFileName: undefined },
    { originalFileName: '../file.mp3' },
    { name: '' },
    { scope: {} },
    { checksum: 'ab'.repeat(32) },
    { sizeBytes: 1024 },
    { storageKey: 'library/file' }
  ])('rejects invalid upload metadata %#', (changes) => {
    expect(
      mediaAssetUploadMetadataSchema.safeParse({
        ...upload,
        ...changes
      }).success
    ).toBe(false);
  });
});

describe('mediaDraftReferenceSchema', () => {
  it('accepts a valid draft reference', () => {
    expect(mediaDraftReferenceSchema.parse(reference)).toEqual(reference);
  });

  it.each([
    { projectId: 'invalid' },
    { productionId: 'invalid' },
    { productionName: '' },
    { revision: 0 },
    { revision: 1.5 },
    { revision: 2_147_483_648 }
  ])('rejects invalid draft references %#', (changes) => {
    expect(
      mediaDraftReferenceSchema.safeParse({
        ...reference,
        ...changes
      }).success
    ).toBe(false);
  });
});

describe('mediaAssetDeletionConfirmationSchema', () => {
  it('accepts a valid confirmation token', () => {
    expect(
      mediaAssetDeletionConfirmationSchema.parse({
        confirmationToken
      })
    ).toEqual({
      confirmationToken
    });
  });

  it.each([
    '',
    'ab'.repeat(31),
    'zz'.repeat(32),
    'AB'.repeat(32),
    null,
    undefined
  ])('rejects invalid confirmation tokens %#', (token) => {
    expect(
      mediaAssetDeletionConfirmationSchema.safeParse({
        confirmationToken: token
      }).success
    ).toBe(false);
  });

  it('rejects additional confirmation fields', () => {
    expect(
      mediaAssetDeletionConfirmationSchema.safeParse({
        confirmationToken,
        force: true
      }).success
    ).toBe(false);
  });
});

describe('mediaAssetDeletionImpactSchema', () => {
  it('accepts an impact with affected drafts', () => {
    expect(mediaAssetDeletionImpactSchema.parse(impact)).toEqual(impact);
  });

  it('accepts an impact without affected drafts', () => {
    expect(
      mediaAssetDeletionImpactSchema.parse({
        ...impact,
        drafts: []
      })
    ).toEqual({
      ...impact,
      drafts: []
    });
  });

  it.each([
    { assetId: 'invalid' },
    { fileId: 'invalid' },
    { confirmationToken: 'invalid' },
    { drafts: [{}] },
    { drafts: null },
    { storageKey: 'library/file' }
  ])('rejects invalid deletion impact %#', (changes) => {
    expect(
      mediaAssetDeletionImpactSchema.safeParse({
        ...impact,
        ...changes
      }).success
    ).toBe(false);
  });
});
