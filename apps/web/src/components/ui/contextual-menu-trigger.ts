import type {
  CompositionAudioPurpose,
  CompositionTemporalElementType
} from '@kinetik/contracts';

const interactionClasses =
  'outline-none transition-[color,background-color,opacity] hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-ring data-[state=open]:opacity-100 aria-expanded:opacity-100 disabled:opacity-40';

export const contextualMenuTriggerClassName = `${interactionClasses} bg-background/80 text-muted-foreground opacity-60 hover:bg-muted hover:text-foreground data-[state=open]:bg-muted data-[state=open]:text-foreground`;

export const contextualMenuOverlayClassName = `${interactionClasses} bg-card/90 text-foreground opacity-80 hover:bg-card hover:text-foreground data-[state=open]:bg-card`;

export const contextualMenuSceneClassName = `${interactionClasses} bg-primary/15 text-foreground opacity-75 hover:bg-primary/25 hover:text-foreground data-[state=open]:bg-primary/25`;

export const contextualMenuElementClasses: Record<
  CompositionTemporalElementType,
  string
> = {
  TEXT: `${interactionClasses} bg-cyan-200/90 text-cyan-950 opacity-80 hover:bg-cyan-200 dark:bg-cyan-800/90 dark:text-cyan-100 dark:hover:bg-cyan-700`,

  IMAGE: `${interactionClasses} bg-teal-200/90 text-teal-950 opacity-80 hover:bg-teal-200 dark:bg-teal-800/90 dark:text-teal-100 dark:hover:bg-teal-700`,

  VIDEO: `${interactionClasses} bg-blue-200/90 text-blue-950 opacity-80 hover:bg-blue-200 dark:bg-blue-800/90 dark:text-blue-100 dark:hover:bg-blue-700`,

  SHAPE: `${interactionClasses} bg-slate-300/90 text-slate-950 opacity-80 hover:bg-slate-300 dark:bg-slate-600/90 dark:text-slate-100 dark:hover:bg-slate-500`
};

export const contextualMenuAudioClasses: Record<
  CompositionAudioPurpose,
  string
> = {
  NARRATION: `${interactionClasses} bg-violet-200/90 text-violet-950 opacity-80 hover:bg-violet-200 dark:bg-violet-800/90 dark:text-violet-100 dark:hover:bg-violet-700`,

  MUSIC: `${interactionClasses} bg-amber-200/90 text-amber-950 opacity-80 hover:bg-amber-200 dark:bg-amber-800/90 dark:text-amber-100 dark:hover:bg-amber-700`,

  SOUND_EFFECT: `${interactionClasses} bg-rose-200/90 text-rose-950 opacity-80 hover:bg-rose-200 dark:bg-rose-800/90 dark:text-rose-100 dark:hover:bg-rose-700`
};
