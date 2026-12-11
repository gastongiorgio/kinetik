import type {
  CreateProductionDraftInput,
  ProductionDraft,
  TemporalCompositionDocument,
  UpdateProductionDraftInput
} from '@kinetik/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiClient } from '@/lib/api/client';
import {
  createProductionDraft,
  getProductionDraft,
  updateProductionDraft
} from '@/lib/api/production-drafts';

const productionId = '550e8400-e29b-41d4-a716-446655440001';

const sceneId = '550e8400-e29b-41d4-a716-446655440002';

const anotherProductionId = '550e8400-e29b-41d4-a716-446655440003';

const endpoint = `/productions/${productionId}/draft`;

const composition: TemporalCompositionDocument = {
  schemaVersion: 1,
  contentType: 'REEL',
  mode: 'TEMPORAL',
  canvas: {
    width: 1080,
    height: 1920,
    backgroundColor: '#FFFFFF'
  },
  safeArea: {
    enabled: false,
    margins: {
      top: 0,
      bottom: 0,
      left: 0,
      right: 0
    }
  },
  timing: {
    fps: 30
  },
  resources: [],
  scenes: [
    {
      id: sceneId,
      name: 'Escena inicial',
      durationMs: 5000,
      layers: []
    }
  ],
  tracks: [],
  output: {
    format: 'MP4'
  }
};

const draft: ProductionDraft = {
  productionId,
  composition,
  revision: 1,
  createdAt: '2026-12-09T12:00:00.000Z',
  updatedAt: '2026-12-09T12:00:00.000Z'
};

const updatedComposition: TemporalCompositionDocument = {
  ...composition,
  canvas: {
    ...composition.canvas,
    backgroundColor: '#000000'
  }
};

const updatedDraft: ProductionDraft = {
  ...draft,
  composition: updatedComposition,
  revision: 2,
  updatedAt: '2026-12-09T12:05:00.000Z'
};

const createInput: CreateProductionDraftInput = {
  composition
};

const updateInput: UpdateProductionDraftInput = {
  composition: updatedComposition,
  expectedRevision: 1
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Production drafts API', () => {
  describe('getProductionDraft', () => {
    it('retrieves and validates a production draft', async () => {
      const signal = new AbortController().signal;

      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: draft
      });

      expect(await getProductionDraft(productionId, signal)).toEqual(draft);

      expect(request).toHaveBeenCalledExactlyOnceWith(endpoint, {
        signal
      });
    });

    it('rejects invalid production identifiers before requesting', async () => {
      const request = vi.spyOn(apiClient, 'get');

      await expect(getProductionDraft('invalid-id')).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid draft responses', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
          ...draft,
          revision: 0
        }
      });

      await expect(getProductionDraft(productionId)).rejects.toThrow();
    });

    it('rejects drafts belonging to another production', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
          ...draft,
          productionId: anotherProductionId
        }
      });

      await expect(getProductionDraft(productionId)).rejects.toThrow(
        'The returned draft belongs to a different production'
      );
    });

    it('accepts equivalent identifiers with different casing', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: draft
      });

      expect(await getProductionDraft(productionId.toUpperCase())).toEqual(
        draft
      );
    });

    it.each([404, 500])('propagates HTTP %s errors', async (status) => {
      const error = {
        response: {
          status
        }
      };

      const request = vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      await expect(getProductionDraft(productionId)).rejects.toBe(error);

      expect(request).toHaveBeenCalledTimes(1);
    });

    it('propagates communication failures', async () => {
      const error = new Error('Connection failed');

      vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      await expect(getProductionDraft(productionId)).rejects.toBe(error);
    });
  });

  describe('createProductionDraft', () => {
    it('creates a draft using the shared input contract', async () => {
      const request = vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: draft
      });

      expect(await createProductionDraft(productionId, createInput)).toEqual(
        draft
      );

      expect(request).toHaveBeenCalledExactlyOnceWith(endpoint, createInput);
    });

    it('rejects invalid identifiers before creating drafts', async () => {
      const request = vi.spyOn(apiClient, 'post');

      await expect(
        createProductionDraft('invalid-id', createInput)
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid compositions before requesting', async () => {
      const request = vi.spyOn(apiClient, 'post');

      await expect(
        createProductionDraft(productionId, {
          composition: {
            ...composition,
            scenes: []
          }
        })
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid creation responses', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: {
          ...draft,
          createdAt: 'invalid-date'
        }
      });

      await expect(
        createProductionDraft(productionId, createInput)
      ).rejects.toThrow();
    });

    it('rejects creation responses for another production', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: {
          ...draft,
          productionId: anotherProductionId
        }
      });

      await expect(
        createProductionDraft(productionId, createInput)
      ).rejects.toThrow('The returned draft belongs to a different production');
    });

    it('preserves draft creation conflicts', async () => {
      const error = {
        response: {
          status: 409,
          data: {
            code: 'DRAFT_ALREADY_EXISTS'
          }
        }
      };

      const request = vi.spyOn(apiClient, 'post').mockRejectedValue(error);

      await expect(
        createProductionDraft(productionId, createInput)
      ).rejects.toBe(error);

      expect(request).toHaveBeenCalledTimes(1);
    });

    it('propagates creation failures', async () => {
      const error = new Error('Creation failed');

      vi.spyOn(apiClient, 'post').mockRejectedValue(error);

      await expect(
        createProductionDraft(productionId, createInput)
      ).rejects.toBe(error);
    });
  });

  describe('updateProductionDraft', () => {
    it('updates the composition with its expected revision', async () => {
      const request = vi.spyOn(apiClient, 'put').mockResolvedValue({
        data: updatedDraft
      });

      expect(await updateProductionDraft(productionId, updateInput)).toEqual(
        updatedDraft
      );

      expect(request).toHaveBeenCalledExactlyOnceWith(endpoint, updateInput);
    });

    it('rejects invalid identifiers before updating drafts', async () => {
      const request = vi.spyOn(apiClient, 'put');

      await expect(
        updateProductionDraft('invalid-id', updateInput)
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it.each([0, -1, 1.5, 2147483648])(
      'rejects invalid expected revision %s',
      async (expectedRevision) => {
        const request = vi.spyOn(apiClient, 'put');

        await expect(
          updateProductionDraft(productionId, {
            ...updateInput,
            expectedRevision
          })
        ).rejects.toThrow();

        expect(request).not.toHaveBeenCalled();
      }
    );

    it('rejects invalid updated compositions', async () => {
      const request = vi.spyOn(apiClient, 'put');

      await expect(
        updateProductionDraft(productionId, {
          ...updateInput,
          composition: {
            ...updatedComposition,
            scenes: []
          }
        })
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid update responses', async () => {
      vi.spyOn(apiClient, 'put').mockResolvedValue({
        data: {
          ...updatedDraft,
          revision: 0
        }
      });

      await expect(
        updateProductionDraft(productionId, updateInput)
      ).rejects.toThrow();
    });

    it('rejects update responses for another production', async () => {
      vi.spyOn(apiClient, 'put').mockResolvedValue({
        data: {
          ...updatedDraft,
          productionId: anotherProductionId
        }
      });

      await expect(
        updateProductionDraft(productionId, updateInput)
      ).rejects.toThrow('The returned draft belongs to a different production');
    });

    it.each([
      'DRAFT_REVISION_CONFLICT',
      'DRAFT_REVISION_EXHAUSTED',
      'PROJECT_ARCHIVED'
    ])('preserves %s conflicts', async (code) => {
      const error = {
        response: {
          status: 409,
          data: {
            code
          }
        }
      };

      const request = vi.spyOn(apiClient, 'put').mockRejectedValue(error);

      await expect(
        updateProductionDraft(productionId, updateInput)
      ).rejects.toBe(error);

      expect(request).toHaveBeenCalledTimes(1);
    });

    it('propagates update failures', async () => {
      const error = new Error('Update failed');

      vi.spyOn(apiClient, 'put').mockRejectedValue(error);

      await expect(
        updateProductionDraft(productionId, updateInput)
      ).rejects.toBe(error);
    });
  });
});
