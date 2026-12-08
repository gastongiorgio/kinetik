import type { CreateProductionInput, Production } from '@kinetik/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiClient } from '@/lib/api/client';
import {
  createProduction,
  getProduction,
  getProductions,
  renameProduction
} from '@/lib/api/productions';

const projectId = '550e8400-e29b-41d4-a716-446655440000';

const production: Production = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  projectId,
  name: 'Producción de prueba',
  contentType: 'REEL',
  createdAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z'
};

const validInput: CreateProductionInput = {
  projectId,
  name: production.name,
  contentType: production.contentType
};

const renamedProduction: Production = {
  ...production,
  name: 'Producción actualizada',
  updatedAt: '2026-12-08T10:15:00.000Z'
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Productions API', () => {
  describe('getProductions', () => {
    it('retrieves and validates the production list', async () => {
      const signal = new AbortController().signal;

      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: [production]
      });

      expect(await getProductions({}, signal)).toEqual([production]);

      expect(request).toHaveBeenCalledWith('/productions', {
        params: {},
        signal
      });
    });

    it('sends the project filter to the API', async () => {
      const signal = new AbortController().signal;

      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: [production]
      });

      expect(await getProductions({ projectId }, signal)).toEqual([production]);

      expect(request).toHaveBeenCalledWith('/productions', {
        params: { projectId },
        signal
      });
    });

    it('accepts an empty production list', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: []
      });

      expect(await getProductions()).toEqual([]);
    });

    it('rejects invalid project filters before sending a request', async () => {
      const request = vi.spyOn(apiClient, 'get');

      await expect(
        getProductions({
          projectId: 'invalid-id'
        })
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid production lists', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: [
          {
            ...production,
            contentType: 'VIDEO'
          }
        ]
      });

      await expect(getProductions()).rejects.toThrow();
    });

    it('propagates communication failures', async () => {
      const error = new Error('Connection failed');

      vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      await expect(getProductions()).rejects.toBe(error);
    });
  });

  describe('getProduction', () => {
    it('retrieves and validates an individual production', async () => {
      const signal = new AbortController().signal;

      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: production
      });

      expect(await getProduction(production.id, signal)).toEqual(production);

      expect(request).toHaveBeenCalledWith(`/productions/${production.id}`, {
        signal
      });
    });

    it('rejects invalid identifiers before sending a request', async () => {
      const request = vi.spyOn(apiClient, 'get');

      await expect(getProduction('invalid-id')).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid production responses', async () => {
      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
          ...production,
          projectId: 'invalid-id'
        }
      });

      await expect(getProduction(production.id)).rejects.toThrow();
    });

    it('propagates communication failures', async () => {
      const error = new Error('Production request failed');

      vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      await expect(getProduction(production.id)).rejects.toBe(error);
    });
  });

  describe('createProduction', () => {
    it.each(['REEL', 'STORY', 'CAROUSEL'] as const)(
      'validates and normalizes %s creation data',
      async (contentType) => {
        const created = {
          ...production,
          contentType
        };

        const request = vi.spyOn(apiClient, 'post').mockResolvedValue({
          data: created
        });

        const result = await createProduction({
          ...validInput,
          contentType,
          name: ` ${production.name} `
        });

        expect(result).toEqual(created);

        expect(request).toHaveBeenCalledWith('/productions', {
          projectId,
          name: production.name,
          contentType
        });
      }
    );

    it('rejects invalid creation data before sending a request', async () => {
      const request = vi.spyOn(apiClient, 'post');

      await expect(
        createProduction({
          ...validInput,
          name: '   '
        })
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid production creation responses', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: {
          ...production,
          id: 'invalid-id'
        }
      });

      await expect(createProduction(validInput)).rejects.toThrow();
    });

    it('propagates creation failures', async () => {
      const error = new Error('Creation failed');

      vi.spyOn(apiClient, 'post').mockRejectedValue(error);

      await expect(createProduction(validInput)).rejects.toBe(error);
    });
  });

  describe('renameProduction', () => {
    it('validates and normalizes production update data', async () => {
      const request = vi.spyOn(apiClient, 'patch').mockResolvedValue({
        data: renamedProduction
      });

      const result = await renameProduction(production.id, {
        name: ` ${renamedProduction.name} `
      });

      expect(result).toEqual(renamedProduction);

      expect(request).toHaveBeenCalledWith(`/productions/${production.id}`, {
        name: renamedProduction.name
      });
    });

    it('rejects invalid identifiers before sending a request', async () => {
      const request = vi.spyOn(apiClient, 'patch');

      await expect(
        renameProduction('invalid-id', {
          name: renamedProduction.name
        })
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid update data before sending a request', async () => {
      const request = vi.spyOn(apiClient, 'patch');

      await expect(
        renameProduction(production.id, {
          name: '   '
        })
      ).rejects.toThrow();

      expect(request).not.toHaveBeenCalled();
    });

    it('rejects invalid production update responses', async () => {
      vi.spyOn(apiClient, 'patch').mockResolvedValue({
        data: {
          ...renamedProduction,
          updatedAt: 'invalid-date'
        }
      });

      await expect(
        renameProduction(production.id, {
          name: renamedProduction.name
        })
      ).rejects.toThrow();
    });

    it('propagates update failures', async () => {
      const error = new Error('Update failed');

      vi.spyOn(apiClient, 'patch').mockRejectedValue(error);

      await expect(
        renameProduction(production.id, {
          name: renamedProduction.name
        })
      ).rejects.toBe(error);
    });
  });
});
