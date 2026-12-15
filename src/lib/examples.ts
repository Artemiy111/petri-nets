import type { MessageKey } from '@/lib/i18n'

export const EXAMPLES = [
  { id: 'producer-consumer', titleKey: 'exampleProducerConsumer' },
  { id: 'dining-philosophers', titleKey: 'exampleDiningPhilosophers' },
  { id: 'mutual-exclusion', titleKey: 'exampleMutualExclusion' },
  { id: 'traffic-light', titleKey: 'exampleTrafficLight' },
  { id: 'assembly-line', titleKey: 'exampleAssemblyLine' },
  { id: 'vending-machine', titleKey: 'exampleVendingMachine' },
] as const satisfies ReadonlyArray<{ id: string; titleKey: MessageKey }>
