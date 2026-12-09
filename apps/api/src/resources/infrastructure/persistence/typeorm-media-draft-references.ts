import { productionDraftRevisionSchema } from '@kinetik/contracts';

import type { DataSource } from 'typeorm';
import { z } from 'zod';

import type {
  MediaDraftReference,
  MediaDraftReferences
} from '../../application/ports/media-draft-references.js';

const draftReferencesSchema = z.array(
  z.strictObject({
    productionId: z.uuid(),
    projectId: z.uuid(),
    productionName: z.string().min(1).max(120),
    revision: productionDraftRevisionSchema
  })
);

export class TypeOrmMediaDraftReferences implements MediaDraftReferences {
  constructor(private readonly dataSource: DataSource) {}

  async findByFileId(fileId: string): Promise<MediaDraftReference[]> {
    const validFileId = z.uuid().parse(fileId);

    const rows: unknown = await this.dataSource.query(
      `
        SELECT
          d.production_id AS "productionId",
          p.project_id AS "projectId",
          p.name AS "productionName",
          d.revision AS "revision"
        FROM production_drafts d
        INNER JOIN productions p
          ON p.id = d.production_id
        WHERE EXISTS (
          SELECT 1
          FROM jsonb_array_elements(
            d.composition -> 'resources'
          ) AS resource(value)
          WHERE lower(resource.value ->> 'assetFileId')
            = lower($1::text)
        )
        ORDER BY d.production_id
      `,
      [validFileId]
    );

    return draftReferencesSchema.parse(rows);
  }
}
