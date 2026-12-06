import { Link } from '@tanstack/react-router';

export function NotFoundPage() {
  return (
    <main className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-sm font-medium text-primary">Error 404</p>

      <h1 className="text-2xl font-semibold">Página no encontrada</h1>

      <p className="text-muted-foreground">
        La dirección solicitada no existe.
      </p>

      <Link
        to="/"
        className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground hover:bg-primary/80"
      >
        Volver al inicio
      </Link>
    </main>
  );
}
