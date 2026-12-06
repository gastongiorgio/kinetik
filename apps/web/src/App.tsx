import { ThemeToggle } from '@/components/theme/theme-toggle';
import { ThemeProvider } from '@/theme/theme-provider';
import './App.css';

export default function App() {
  return (
    <ThemeProvider>
      <main className="app bg-background text-foreground">
        <section className="relative w-full max-w-md space-y-5 rounded-xl border bg-card p-8 text-card-foreground">
          <div className="absolute top-3 right-3">
            <ThemeToggle />
          </div>

          <img
            src="/kinetik-icon.png"
            alt=""
            width={64}
            height={64}
            className="mx-auto size-16 rounded-xl"
          />

          <h1 className="text-3xl font-semibold tracking-tight">Kinetik</h1>

          <p className="text-muted-foreground">
            Plataforma de producción multimedia.
          </p>

          <div className="flex items-center justify-center gap-2 border-t pt-5">
            <span
              className="size-2 rounded-full bg-success"
              aria-hidden="true"
            />

            <p className="text-xs text-muted-foreground">
              Entorno de desarrollo
            </p>
          </div>
        </section>
      </main>
    </ThemeProvider>
  );
}
