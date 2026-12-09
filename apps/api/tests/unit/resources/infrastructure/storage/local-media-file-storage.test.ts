import { createHash, randomUUID } from 'node:crypto';

import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile
} from 'node:fs/promises';

import { tmpdir } from 'node:os';
import { join, parse } from 'node:path';
import { Readable } from 'node:stream';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { LocalMediaFileStorage } from '../../../../../src/resources/infrastructure/storage/local-media-file-storage.js';

describe('LocalMediaFileStorage', () => {
  let workspace: string;
  let rootDirectory: string;
  let storage: LocalMediaFileStorage;

  const fileId = '550e8400-e29b-41d4-a716-446655440001';

  const productionId = '550e8400-e29b-41d4-a716-446655440002';

  const libraryKey = `library/${fileId}`;

  const productionKey = `productions/${productionId}/resources/${fileId}`;

  const content = Buffer.from('Kinetik media storage test');

  const maxBytes = 1024;

  function uploadDirectory(): string {
    return join(rootDirectory, 'temporary', 'uploads');
  }

  function stage(data: Buffer = content, limit = maxBytes) {
    return storage.stage(Readable.from([data]), limit);
  }

  beforeEach(async () => {
    workspace = await mkdtemp(join(tmpdir(), 'kinetik-media-storage-'));

    rootDirectory = join(workspace, 'data');

    storage = new LocalMediaFileStorage(rootDirectory);
  });

  afterEach(async () => {
    await rm(workspace, {
      recursive: true,
      force: true
    });
  });

  describe('Storage configuration', () => {
    it('rejects relative storage roots', () => {
      expect(() => new LocalMediaFileStorage('relative/data')).toThrow(
        'The storage root must be an absolute path'
      );
    });

    it('rejects filesystem roots', () => {
      expect(() => new LocalMediaFileStorage(parse(workspace).root)).toThrow(
        'The storage root must not be a filesystem root'
      );
    });

    it('creates the storage root when needed', async () => {
      const staged = await stage();

      expect(await readFile(await storage.getStagedPath(staged.id))).toEqual(
        content
      );
    });
  });

  describe('Staging', () => {
    it('stores bytes and calculates their size and SHA-256 hash', async () => {
      const staged = await stage();

      expect(staged.sizeBytes).toBe(content.length);

      expect(staged.checksum).toBe(
        createHash('sha256').update(content).digest('hex')
      );

      expect(await readFile(await storage.getStagedPath(staged.id))).toEqual(
        content
      );
    });

    it('calculates size and checksum across multiple chunks', async () => {
      const chunks = [
        Buffer.from('Kinetik '),
        Buffer.from('media '),
        Buffer.from('resource')
      ];

      const expected = Buffer.concat(chunks);

      const staged = await storage.stage(Readable.from(chunks), maxBytes);

      expect(staged.sizeBytes).toBe(expected.length);

      expect(staged.checksum).toBe(
        createHash('sha256').update(expected).digest('hex')
      );

      expect(await readFile(await storage.getStagedPath(staged.id))).toEqual(
        expected
      );
    });

    it('accepts files exactly at the configured size limit', async () => {
      const staged = await stage(content, content.length);

      expect(staged.sizeBytes).toBe(content.length);
    });

    it('assigns unique identifiers to independent uploads', async () => {
      const first = await stage();
      const second = await stage();

      expect(first.id).not.toBe(second.id);

      expect(first.checksum).toBe(second.checksum);

      expect(await readdir(uploadDirectory())).toHaveLength(2);
    });

    it('supports simultaneous independent uploads', async () => {
      const firstContent = Buffer.from('First');
      const secondContent = Buffer.from('Second');

      const [first, second] = await Promise.all([
        stage(firstContent),
        stage(secondContent)
      ]);

      expect(first.id).not.toBe(second.id);

      expect(await readFile(await storage.getStagedPath(first.id))).toEqual(
        firstContent
      );

      expect(await readFile(await storage.getStagedPath(second.id))).toEqual(
        secondContent
      );
    });

    it('rejects empty files and removes temporary data', async () => {
      await expect(stage(Buffer.alloc(0))).rejects.toMatchObject({
        code: 'EMPTY_FILE'
      });

      expect(await readdir(uploadDirectory())).toEqual([]);
    });

    it('rejects oversized files and removes temporary data', async () => {
      await expect(stage(Buffer.alloc(11), 10)).rejects.toMatchObject({
        code: 'FILE_TOO_LARGE'
      });

      expect(await readdir(uploadDirectory())).toEqual([]);
    });

    it('enforces the size limit across multiple chunks', async () => {
      const chunks = [
        Buffer.from('12345'),
        Buffer.from('67890'),
        Buffer.from('1')
      ];

      await expect(
        storage.stage(Readable.from(chunks), 10)
      ).rejects.toMatchObject({
        code: 'FILE_TOO_LARGE'
      });

      expect(await readdir(uploadDirectory())).toEqual([]);
    });

    it.each([
      0,
      -1,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.MAX_SAFE_INTEGER + 1
    ])('rejects invalid size limits: %s', async (limit) => {
      await expect(stage(content, limit)).rejects.toMatchObject({
        code: 'INVALID_LIMIT'
      });
    });

    it('removes partial files when the source stream fails', async () => {
      function* failingSource() {
        yield Buffer.from('Partial content');

        throw new Error('Source stream failed');
      }

      await expect(
        storage.stage(Readable.from(failingSource()), maxBytes)
      ).rejects.toThrow('Source stream failed');

      expect(await readdir(uploadDirectory())).toEqual([]);
    });
  });

  describe('Publishing', () => {
    it.each([libraryKey, productionKey])(
      'publishes files under %s',
      async (key) => {
        const staged = await stage();

        await storage.publish(staged.id, key);

        expect(await readFile(await storage.getManagedPath(key))).toEqual(
          content
        );

        expect(await readFile(await storage.getStagedPath(staged.id))).toEqual(
          content
        );
      }
    );

    it('preserves the published file when staging is discarded', async () => {
      const staged = await stage();

      await storage.publish(staged.id, libraryKey);

      await storage.discard(staged.id);

      await expect(storage.getStagedPath(staged.id)).rejects.toMatchObject({
        code: 'NOT_FOUND'
      });

      expect(await readFile(await storage.getManagedPath(libraryKey))).toEqual(
        content
      );
    });

    it('never overwrites an existing destination', async () => {
      const first = await stage();

      const second = await stage(Buffer.from('Replacement'));

      await storage.publish(first.id, libraryKey);

      await expect(
        storage.publish(second.id, libraryKey)
      ).rejects.toMatchObject({
        code: 'EEXIST'
      });

      expect(await readFile(await storage.getManagedPath(libraryKey))).toEqual(
        content
      );
    });

    it('allows only one concurrent publication to the same key', async () => {
      const firstContent = Buffer.from('First');
      const secondContent = Buffer.from('Second');

      const first = await stage(firstContent);
      const second = await stage(secondContent);

      const results = await Promise.allSettled([
        storage.publish(first.id, libraryKey),
        storage.publish(second.id, libraryKey)
      ]);

      expect(
        results.filter((result) => result.status === 'fulfilled')
      ).toHaveLength(1);

      const expected =
        results[0].status === 'fulfilled' ? firstContent : secondContent;

      expect(await readFile(await storage.getManagedPath(libraryKey))).toEqual(
        expected
      );
    });

    it('rejects publishing nonexistent staged files', async () => {
      await expect(
        storage.publish(randomUUID(), libraryKey)
      ).rejects.toMatchObject({
        code: 'NOT_FOUND'
      });
    });
  });

  describe('Managed file removal', () => {
    it('removes a published file', async () => {
      const staged = await stage();

      await storage.publish(staged.id, libraryKey);

      await storage.discard(staged.id);

      await storage.remove(libraryKey);

      await expect(storage.getManagedPath(libraryKey)).rejects.toMatchObject({
        code: 'NOT_FOUND'
      });
    });

    it('discards temporary files', async () => {
      const staged = await stage();

      await storage.discard(staged.id);

      expect(await readdir(uploadDirectory())).toEqual([]);
    });

    it('supports repeated temporary file removal', async () => {
      const staged = await stage();

      await storage.discard(staged.id);

      await expect(storage.discard(staged.id)).resolves.toBeUndefined();
    });

    it('supports repeated managed file removal', async () => {
      const staged = await stage();

      await storage.publish(staged.id, libraryKey);

      await storage.remove(libraryKey);

      await expect(storage.remove(libraryKey)).resolves.toBeUndefined();
    });

    it('removes nonexistent files without failing', async () => {
      await expect(storage.remove(libraryKey)).resolves.toBeUndefined();

      await expect(storage.discard(randomUUID())).resolves.toBeUndefined();
    });

    it('does not remove unrelated files', async () => {
      const first = await stage();

      const second = await stage(Buffer.from('Other resource'));

      const secondKey = `library/${randomUUID()}`;

      await storage.publish(first.id, libraryKey);

      await storage.publish(second.id, secondKey);

      await storage.remove(libraryKey);

      expect(await readFile(await storage.getManagedPath(secondKey))).toEqual(
        Buffer.from('Other resource')
      );
    });
  });

  describe('Path safety', () => {
    it.each([
      '',
      '../image.png',
      '/tmp/image.png',
      'C:\\Users\\image.png',
      `library/../${fileId}`,
      `library/${fileId}/extra`,
      `library\\${fileId}`,
      `library/${fileId}.png`,
      `library/${fileId}\n`,
      `library/${fileId.toUpperCase()}`,
      `productions/${productionId}/${fileId}`,
      `temporary/uploads/${fileId}`
    ])('rejects invalid managed keys: %#', async (key) => {
      await expect(storage.getManagedPath(key)).rejects.toMatchObject({
        code: 'INVALID_KEY'
      });

      await expect(storage.remove(key)).rejects.toMatchObject({
        code: 'INVALID_KEY'
      });
    });

    it.each([
      '',
      '../image.png',
      '/tmp/image.png',
      `../${fileId}`,
      `${fileId}/extra`,
      `${fileId}\n`,
      fileId.toUpperCase()
    ])('rejects invalid staging identifiers: %#', async (id) => {
      await expect(storage.getStagedPath(id)).rejects.toMatchObject({
        code: 'INVALID_KEY'
      });

      await expect(storage.discard(id)).rejects.toMatchObject({
        code: 'INVALID_KEY'
      });
    });

    it('rejects invalid publication destinations', async () => {
      const staged = await stage();

      await expect(
        storage.publish(staged.id, '../outside')
      ).rejects.toMatchObject({
        code: 'INVALID_KEY'
      });

      expect(await readFile(await storage.getStagedPath(staged.id))).toEqual(
        content
      );
    });

    it('does not treat directories as managed files', async () => {
      await mkdir(join(rootDirectory, 'library', fileId), {
        recursive: true
      });

      await expect(storage.getManagedPath(libraryKey)).rejects.toMatchObject({
        code: 'UNSAFE_PATH'
      });

      await expect(storage.remove(libraryKey)).rejects.toMatchObject({
        code: 'UNSAFE_PATH'
      });
    });

    it('rejects directory links that lead outside managed storage', async () => {
      const outsideDirectory = join(workspace, 'outside');

      await mkdir(outsideDirectory);

      await writeFile(join(outsideDirectory, fileId), 'External file');

      const staged = await stage();

      await symlink(
        outsideDirectory,
        join(rootDirectory, 'library'),
        'junction'
      );

      await expect(storage.getManagedPath(libraryKey)).rejects.toMatchObject({
        code: 'UNSAFE_PATH'
      });

      await expect(
        storage.publish(staged.id, libraryKey)
      ).rejects.toMatchObject({
        code: 'UNSAFE_PATH'
      });

      await expect(storage.remove(libraryKey)).rejects.toMatchObject({
        code: 'UNSAFE_PATH'
      });

      expect(await readFile(join(outsideDirectory, fileId), 'utf8')).toBe(
        'External file'
      );
    });

    it('rejects a regular file in place of a storage directory', async () => {
      const staged = await stage();

      await writeFile(join(rootDirectory, 'library'), 'Not a directory');

      await expect(
        storage.publish(staged.id, libraryKey)
      ).rejects.toMatchObject({
        code: 'UNSAFE_PATH'
      });

      expect(await readFile(join(rootDirectory, 'library'), 'utf8')).toBe(
        'Not a directory'
      );
    });
  });
});
