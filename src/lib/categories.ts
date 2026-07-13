export interface CategoryConfig {
  key: string
  label: string
  emoji: string
  description: string
  color: string
  bgColor: string
  gradient: string
}

export const CATEGORIES: CategoryConfig[] = [
  {
    key: 'basiques',
    label: 'Basiques',
    emoji: '☕',
    description: 'Le quotidien, les anecdotes, les petites préférences',
    color: 'text-amber-700',
    bgColor: 'bg-amber-50',
    gradient: 'from-amber-400 to-orange-500',
  },
  {
    key: 'reflexion',
    label: 'Réflexion',
    emoji: '💭',
    description: 'La dynamique du couple, projets d\'avenir, analyse de soi',
    color: 'text-rose-700',
    bgColor: 'bg-rose-50',
    gradient: 'from-rose-400 to-pink-500',
  },
  {
    key: 'philosophiques',
    label: 'Philosophiques',
    emoji: '🌌',
    description: 'Débats sur la morale, l\'humanité, les dilemmes éthiques',
    color: 'text-purple-700',
    bgColor: 'bg-purple-50',
    gradient: 'from-purple-400 to-violet-500',
  },
  {
    key: 'torrides',
    label: 'Torrides',
    emoji: '🔥',
    description: 'L\'intimité douce, les désirs avouables',
    color: 'text-red-700',
    bgColor: 'bg-red-50',
    gradient: 'from-red-400 to-rose-600',
  },
  {
    key: 'torrides_promax',
    label: 'Torrides Promax',
    emoji: '⛔',
    description: 'Fantasmes absolus, absence de tabou, confessions crues',
    color: 'text-red-900',
    bgColor: 'bg-red-950',
    gradient: 'from-red-600 to-red-900',
  },
  {
    key: 'tu_me_connais_vraiment',
    label: 'Tu me connais vraiment ?',
    emoji: '🎯',
    description: 'Testez vos connaissances l\'un sur l\'autre',
    color: 'text-emerald-700',
    bgColor: 'bg-emerald-50',
    gradient: 'from-emerald-400 to-teal-500',
  },
  {
    key: 'dilemmes_absurdes',
    label: 'Dilemmes Absurdes',
    emoji: '🤔',
    description: 'Le fameux "Tu préfères ?" version absurde',
    color: 'text-sky-700',
    bgColor: 'bg-sky-50',
    gradient: 'from-sky-400 to-cyan-500',
  },
]

export function getCategoryConfig(key: string): CategoryConfig {
  return CATEGORIES.find((c) => c.key === key) || CATEGORIES[0]
}

export const CATEGORY_LABELS: Record<string, string> = {
  all: 'Toutes les catégories',
  basiques: 'Basiques',
  reflexion: 'Réflexion',
  philosophiques: 'Philosophiques',
  torrides: 'Torrides',
  torrides_promax: 'Torrides Promax',
  tu_me_connais_vraiment: 'Tu me connais vraiment ?',
  dilemmes_absurdes: 'Dilemmes Absurdes',
}