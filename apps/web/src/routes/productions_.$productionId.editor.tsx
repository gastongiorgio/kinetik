import { productionSchema } from '@kinetik/contracts';
import { createFileRoute } from '@tanstack/react-router';
import { ProductionEditorPage } from '@/pages/production-editor-page';

interface EditorSearch {
  jobId?: string | undefined;
}

export const Route = createFileRoute('/productions_/$productionId/editor')({
  validateSearch: (search: Record<string, unknown>): EditorSearch => {
    const result = productionSchema.shape.id.safeParse(search.jobId);
    return { jobId: result.success ? result.data : undefined };
  },
  component: function ProductionEditorRoute() {
    const { productionId } = Route.useParams();
    const { jobId } = Route.useSearch();
    return (
      <ProductionEditorPage
        key={productionId}
        productionId={productionId}
        initialJobId={jobId}
      />
    );
  }
});
