import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import { RegisterNarrationResultUseCase } from '../../../src/narration/application/use-cases/register-narration-result.use-case.js';
import {
  ProductionNotFoundError,
  ProductionProjectNotFoundError,
  ProductionProjectArchivedError
} from '../../../src/productions/application/errors/production.errors.js';
import { Production } from '../../../src/productions/domain/production.js';
import { Project } from '../../../src/projects/domain/project.js';
import { MediaAssetApplicationError } from '../../../src/resources/application/errors/media-asset.errors.js';
import { MediaAsset } from '../../../src/resources/domain/media-asset.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

function setup() {
  const fixture = createNarrationResultsFixture();
  const { projectId, productionId, audioAssetId, assetFileId, speech } =
    fixture;
  const now = new Date('2026-12-22T09:00:00.000Z');
  const project = Project.create({ name: 'Test' }, projectId, now);
  const production = Production.create(
    { projectId, name: 'Reel', contentType: 'REEL' },
    productionId,
    now
  );
  function audio(generated = true, owner = projectId) {
    const create = generated ? MediaAsset.createGenerated : MediaAsset.create;
    return create(
      { name: 'Audio', scope: { type: 'PROJECT', projectId: owner } },
      { assetId: audioAssetId, fileId: assetFileId },
      { ...speech.output.audio, originalFileName: 'audio.wav' },
      now
    );
  }
  const getProduction = vi
    .fn<() => Promise<Production | null>>()
    .mockResolvedValue(production);
  const getProject = vi
    .fn<() => Promise<Project | null>>()
    .mockResolvedValue(project);
  const getAsset = vi.fn().mockResolvedValue(audio());
  const insert = vi.fn().mockResolvedValue(undefined);
  const register = new RegisterNarrationResultUseCase(
    { execute: getProduction },
    { execute: getProject },
    { getAsset },
    { insert }
  );
  return {
    ...fixture,
    project,
    audio,
    getProduction,
    getProject,
    getAsset,
    insert,
    register
  };
}

describe('RegisterNarrationResultUseCase', () => {
  it.each(['speech', 'subtitles'] as const)(
    'stores a validated %s result once',
    async (kind) => {
      const f = setup();
      if (kind === 'subtitles') f.getAsset.mockResolvedValue(f.audio(false));
      await f.register.execute(f[kind]);
      expect(f.getProduction).toHaveBeenCalledWith(f.productionId);
      expect(f.getProject).toHaveBeenCalledWith(f.projectId);
      expect(f.getAsset).toHaveBeenCalledWith(f.audioAssetId);
      expect(f.insert).toHaveBeenCalledExactlyOnceWith(f[kind]);
    }
  );

  it('rejects malformed input before any lookup', async () => {
    const f = setup();
    await expect(
      f.register.execute({ ...f.speech, id: 'bad' })
    ).rejects.toBeInstanceOf(ZodError);
    expect(f.getProduction).not.toHaveBeenCalled();
    expect(f.insert).not.toHaveBeenCalled();
  });

  it('stops when the production is missing', async () => {
    const f = setup();
    f.getProduction.mockResolvedValue(null);
    await expect(f.register.execute(f.speech)).rejects.toBeInstanceOf(
      ProductionNotFoundError
    );
    expect(f.getProject).not.toHaveBeenCalled();
    expect(f.getAsset).not.toHaveBeenCalled();
    expect(f.insert).not.toHaveBeenCalled();
  });

  it('stops when the project is missing', async () => {
    const f = setup();
    f.getProject.mockResolvedValue(null);
    await expect(f.register.execute(f.speech)).rejects.toBeInstanceOf(
      ProductionProjectNotFoundError
    );
    expect(f.getAsset).not.toHaveBeenCalled();
    expect(f.insert).not.toHaveBeenCalled();
  });

  it('prevents writes to an archived project', async () => {
    const f = setup();
    f.getProject.mockResolvedValue(
      Project.rehydrate({ ...f.project.toSnapshot(), status: 'ARCHIVED' })
    );
    await expect(f.register.execute(f.subtitles)).rejects.toBeInstanceOf(
      ProductionProjectArchivedError
    );
    expect(f.getAsset).not.toHaveBeenCalled();
    expect(f.insert).not.toHaveBeenCalled();
  });

  it('preserves the resource lookup failure', async () => {
    const f = setup();
    const error = new MediaAssetApplicationError(
      'ASSET_NOT_FOUND',
      'Missing audio'
    );
    f.getAsset.mockRejectedValue(error);
    await expect(f.register.execute(f.subtitles)).rejects.toBe(error);
    expect(f.insert).not.toHaveBeenCalled();
  });

  it('rejects audio from another project', async () => {
    const f = setup();
    f.getAsset.mockResolvedValue(f.audio(true, randomUUID()));
    await expect(f.register.execute(f.subtitles)).rejects.toMatchObject({
      code: 'RESOURCE_SCOPE_MISMATCH'
    });
    expect(f.insert).not.toHaveBeenCalled();
  });

  it('rejects imported audio for synthesis', async () => {
    const f = setup();
    f.getAsset.mockResolvedValue(f.audio(false));
    await expect(f.register.execute(f.speech)).rejects.toMatchObject({
      code: 'INVALID_AUDIO_ORIGIN'
    });
    expect(f.insert).not.toHaveBeenCalled();
  });

  it('propagates insert failures without retrying', async () => {
    const f = setup();
    const error = new Error('Insert failed');
    f.insert.mockRejectedValue(error);
    await expect(f.register.execute(f.speech)).rejects.toBe(error);
    expect(f.insert).toHaveBeenCalledTimes(1);
  });
});
