export default function App() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6 lg:p-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Kinetik</h1>

        <p className="text-muted-foreground">
          Plataforma de producción multimedia.
        </p>
      </div>

      <section className="space-y-3 rounded-xl border bg-card p-6 text-card-foreground">
        <h2 className="text-lg font-semibold">Inicio</h2>

        <p className="text-muted-foreground">
          Seleccioná un módulo del menú lateral para acceder a su espacio de
          trabajo.
        </p>

        <p className="border-t pt-4 text-xs text-muted-foreground">
          Entorno de desarrollo
        </p>
      </section>
    </main>
  );
}
