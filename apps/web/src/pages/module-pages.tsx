interface ModulePageProps {
  title: string;
  description: string;
}

function ModulePage({ title, description }: ModulePageProps) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6 lg:p-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>

        <p className="text-muted-foreground">{description}</p>
      </div>

      <section className="space-y-2 rounded-xl border bg-card p-6 text-card-foreground">
        <h2 className="text-sm font-semibold">Pendiente de implementación</h2>

        <p className="text-sm text-muted-foreground">
          Las funcionalidades de este módulo estarán disponibles en próximas
          etapas del desarrollo.
        </p>
      </section>
    </main>
  );
}

export function ProjectsPage() {
  return (
    <ModulePage
      title="Proyectos"
      description="Organizá tus proyectos y su contenido multimedia."
    />
  );
}

export function ResourcesPage() {
  return (
    <ModulePage
      title="Biblioteca de recursos"
      description="Administrá imágenes, videos, audios y otros recursos reutilizables."
    />
  );
}

export function ProductionsPage() {
  return (
    <ModulePage
      title="Producciones"
      description="Creá y administrá reels, historias y carruseles."
    />
  );
}

export function TemplatesPage() {
  return (
    <ModulePage
      title="Plantillas"
      description="Administrá configuraciones reutilizables de producción."
    />
  );
}

export function ToolsPage() {
  return (
    <ModulePage
      title="Herramientas"
      description="Accedé a las herramientas independientes de procesamiento multimedia."
    />
  );
}

export function SettingsPage() {
  return (
    <ModulePage
      title="Configuración"
      description="Administrá las preferencias de Kinetik."
    />
  );
}
