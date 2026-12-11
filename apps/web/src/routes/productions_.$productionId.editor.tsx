import { createFileRoute } from '@tanstack/react-router';

import { ProductionEditorPage } from '@/pages/production-editor-page';

export const Route = createFileRoute('/productions_/$productionId/editor')({
  component: function ProductionEditorRoute() {
    const { productionId } = Route.useParams();

    return (
      <ProductionEditorPage key={productionId} productionId={productionId} />
    );
  }
});
