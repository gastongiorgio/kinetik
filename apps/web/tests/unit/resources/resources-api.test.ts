import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiClient } from '@/lib/api/client';

import {
  getMediaImportCapabilities,
  getMediaAssets,
  getMediaAsset,
  importMediaAsset,
  getMediaAssetContentUrl,
  getMediaAssetDeletionImpact,
  deleteMediaAsset,
  getProductionResources,
  addProductionResources,
  removeProductionResource
} from '@/lib/api/resources';

import {
  asset,
  projectAsset,
  pendingAsset,
  deletedAsset,
  projectId,
  productionId,
  validInput,
  deletionImpact,
  createUploadFile
} from './fixtures';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Resources API', () => {
  describe('Production workspace resources', () => {
    const endpoint = `/productions/${productionId}/resources`;

    it('retrieves the persisted workspace selection', async () => {
      const signal = new AbortController().signal;

      const selection = {
        assetIds: [asset.id]
      };

      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: selection
      });

      expect(await getProductionResources(productionId, signal)).toEqual(
        selection
      );

      expect(request).toHaveBeenCalledExactlyOnceWith(endpoint, { signal });
    });

    it('adds multiple assets through a single request', async () => {
      const selection = {
        assetIds: [asset.id, projectAsset.id]
      };

      const request = vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: selection
      });

      expect(await addProductionResources(productionId, selection)).toEqual(
        selection
      );

      expect(request).toHaveBeenCalledExactlyOnceWith(endpoint, selection);
    });

    it('removes only the workspace association', async () => {
      const request = vi.spyOn(apiClient, 'delete').mockResolvedValue({
        data: { assetIds: [] }
      });

      expect(await removeProductionResource(productionId, asset.id)).toEqual({
        assetIds: []
      });

      expect(request).toHaveBeenCalledExactlyOnceWith(
        `${endpoint}/${asset.id}`
      );
    });

    it('rejects an invalid workspace response', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
          assetIds: ['invalid']
        }
      });

      await expect(getProductionResources(productionId)).rejects.toThrow();
    });

    it('rejects an empty addition before sending a request', async () => {
      const request = vi.spyOn(apiClient, 'post');

      await expect(
        addProductionResources(productionId, {
          assetIds: []
        })
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });
  });

  describe('getMediaImportCapabilities', () => {
    it('retrieves the configured import limit and forwards cancellation', async () => {
      const signal = new AbortController().signal;

      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
          maxImportBytes: 536_870_912
        }
      });

      expect(await getMediaImportCapabilities(signal)).toEqual({
        maxImportBytes: 536_870_912
      });

      expect(request).toHaveBeenCalledExactlyOnceWith('/assets/capabilities', {
        signal
      });
    });

    it('rejects an invalid import limit', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
          maxImportBytes: 0
        }
      });

      await expect(getMediaImportCapabilities()).rejects.toThrow();
    });

    it('propagates capability request failures', async () => {
      const error = new Error('Capabilities unavailable');

      vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      await expect(getMediaImportCapabilities()).rejects.toBe(error);
    });
  });

  describe('getMediaAssets', () => {
    it('retrieves and validates the resource list', async () => {
      const signal = new AbortController().signal;

      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: [asset]
      });

      expect(await getMediaAssets({}, signal)).toEqual([asset]);

      expect(request).toHaveBeenCalledWith('/assets', {
        params: {},
        signal
      });
    });

    it('sends project, production, media type and search filters', async () => {
      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: [projectAsset]
      });

      const query = {
        projectId,
        productionId,
        mediaType: 'IMAGE' as const,
        search: '  portada  '
      };

      await getMediaAssets(query);

      expect(request).toHaveBeenCalledWith('/assets', {
        params: {
          ...query,
          search: 'portada'
        },
        signal: undefined
      });
    });

    it('accepts an empty resource list', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: []
      });

      expect(await getMediaAssets()).toEqual([]);
    });

    it.each([{ projectId: 'invalid-id' }, { productionId }, { search: '   ' }])(
      'rejects invalid filters %#',
      async (query) => {
        const request = vi.spyOn(apiClient, 'get');

        await expect(getMediaAssets(query)).rejects.toThrow();

        expect(request).not.toHaveBeenCalled();
      }
    );

    it('rejects invalid resource lists', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: [
          {
            ...asset,
            file: {
              ...asset.file,
              checksum: 'invalid'
            }
          }
        ]
      });

      await expect(getMediaAssets()).rejects.toThrow();
    });

    it('propagates communication failures', async () => {
      const error = new Error('Connection failed');

      vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      await expect(getMediaAssets()).rejects.toBe(error);
    });
  });

  describe('getMediaAsset', () => {
    it.each([asset, pendingAsset, deletedAsset])(
      'retrieves metadata in $file.availability state',
      async (resource) => {
        const signal = new AbortController().signal;

        const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
          data: resource
        });

        expect(await getMediaAsset(resource.id, signal)).toEqual(resource);

        expect(request).toHaveBeenCalledWith(`/assets/${resource.id}`, {
          signal
        });
      }
    );

    it('rejects invalid resource identifiers', async () => {
      const request = vi.spyOn(apiClient, 'get');

      await expect(getMediaAsset('invalid-id')).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects private storage fields in responses', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
          ...asset,
          file: {
            ...asset.file,
            storageKey: 'library/private'
          }
        }
      });

      await expect(getMediaAsset(asset.id)).rejects.toThrow();
    });

    it('propagates resource retrieval errors', async () => {
      const error = new Error('Resource request failed');

      vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      await expect(getMediaAsset(asset.id)).rejects.toBe(error);
    });
  });

  describe('importMediaAsset', () => {
    it('builds multipart data and preserves the Unicode file name', async () => {
      const file = createUploadFile();

      const request = vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: asset
      });

      const result = await importMediaAsset(
        {
          ...validInput,
          name: `  ${asset.name}  `
        },
        file
      );

      expect(result).toEqual(asset);

      expect(request).toHaveBeenCalledTimes(1);

      const [url, body, config] = request.mock.calls[0];

      expect(url).toBe('/assets');

      expect(body).toBeInstanceOf(FormData);

      if (!(body instanceof FormData)) {
        throw new Error('Expected multipart form data');
      }

      expect(JSON.parse(String(body.get('metadata')))).toEqual({
        ...validInput,
        originalFileName: file.name
      });

      expect(body.get('file')).toBe(file);

      expect([...body.keys()].sort()).toEqual(['file', 'metadata']);

      expect(config?.timeout).toBe(120_000);

      expect(config?.headers).toBeUndefined();
    });

    it('forwards cancellation and upload progress options', async () => {
      const signal = new AbortController().signal;

      const onUploadProgress = vi.fn();

      const request = vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: asset
      });

      await importMediaAsset(validInput, createUploadFile(), {
        signal,
        onUploadProgress
      });

      expect(request).toHaveBeenCalledWith('/assets', expect.any(FormData), {
        timeout: 120_000,
        signal,
        onUploadProgress
      });
    });

    it('rejects empty files before sending a request', async () => {
      const request = vi.spyOn(apiClient, 'post');

      const file = new File([], 'empty.png');

      await expect(importMediaAsset(validInput, file)).rejects.toThrow(
        'El archivo multimedia está vacío.'
      );

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid import metadata', async () => {
      const request = vi.spyOn(apiClient, 'post');

      await expect(
        importMediaAsset(
          {
            ...validInput,
            name: '   '
          },
          createUploadFile()
        )
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid file names', async () => {
      const request = vi.spyOn(apiClient, 'post');

      const file = new File(['data'], '..');

      await expect(importMediaAsset(validInput, file)).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid import responses', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: {
          ...asset,
          file: {
            ...asset.file,
            sizeBytes: 0
          }
        }
      });

      await expect(
        importMediaAsset(validInput, createUploadFile())
      ).rejects.toThrow();
    });

    it('propagates import failures', async () => {
      const error = new Error('Import failed');

      vi.spyOn(apiClient, 'post').mockRejectedValue(error);

      await expect(
        importMediaAsset(validInput, createUploadFile())
      ).rejects.toBe(error);
    });
  });

  describe('getMediaAssetContentUrl', () => {
    it('builds a content URL using the shared API base URL', () => {
      expect(getMediaAssetContentUrl(asset.id)).toBe(
        `/api/assets/${asset.id}/content`
      );
    });

    it('rejects invalid resource identifiers', () => {
      expect(() => getMediaAssetContentUrl('../outside')).toThrow();
    });
  });

  describe('getMediaAssetDeletionImpact', () => {
    it('retrieves affected drafts and the confirmation token', async () => {
      const signal = new AbortController().signal;

      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: deletionImpact
      });

      expect(await getMediaAssetDeletionImpact(asset.id, signal)).toEqual(
        deletionImpact
      );

      expect(request).toHaveBeenCalledWith(
        `/assets/${asset.id}/deletion-impact`,
        {
          signal
        }
      );
    });

    it('rejects invalid resource identifiers', async () => {
      const request = vi.spyOn(apiClient, 'get');

      await expect(getMediaAssetDeletionImpact('invalid-id')).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid deletion impact responses', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
          ...deletionImpact,
          confirmationToken: 'invalid'
        }
      });

      await expect(getMediaAssetDeletionImpact(asset.id)).rejects.toThrow();
    });

    it('propagates deletion impact request failures', async () => {
      const error = new Error('Impact request failed');

      vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      await expect(getMediaAssetDeletionImpact(asset.id)).rejects.toBe(error);
    });
  });

  describe('deleteMediaAsset', () => {
    it('sends the confirmation token and validates the response', async () => {
      const request = vi.spyOn(apiClient, 'delete').mockResolvedValue({
        data: deletedAsset
      });

      const confirmation = {
        confirmationToken: deletionImpact.confirmationToken
      };

      expect(await deleteMediaAsset(asset.id, confirmation)).toEqual(
        deletedAsset
      );

      expect(request).toHaveBeenCalledWith(`/assets/${asset.id}`, {
        params: confirmation
      });
    });

    it('rejects invalid resource identifiers', async () => {
      const request = vi.spyOn(apiClient, 'delete');

      await expect(
        deleteMediaAsset('invalid-id', {
          confirmationToken: deletionImpact.confirmationToken
        })
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it.each(['', 'invalid', 'zz'.repeat(32)])(
      'rejects invalid confirmation tokens %#',
      async (confirmationToken) => {
        const request = vi.spyOn(apiClient, 'delete');

        await expect(
          deleteMediaAsset(asset.id, {
            confirmationToken
          })
        ).rejects.toThrow();

        expect(request).not.toHaveBeenCalled();
      }
    );

    it('rejects invalid deletion responses', async () => {
      vi.spyOn(apiClient, 'delete').mockResolvedValue({
        data: {
          ...deletedAsset,
          file: {
            ...deletedAsset.file,
            availability: 'UNKNOWN'
          }
        }
      });

      await expect(
        deleteMediaAsset(asset.id, {
          confirmationToken: deletionImpact.confirmationToken
        })
      ).rejects.toThrow();
    });

    it('propagates deletion failures', async () => {
      const error = new Error('Deletion failed');

      vi.spyOn(apiClient, 'delete').mockRejectedValue(error);

      await expect(
        deleteMediaAsset(asset.id, {
          confirmationToken: deletionImpact.confirmationToken
        })
      ).rejects.toBe(error);
    });
  });
});
