// What a Player can tell teammates about a place with one drag of the mouse. How long and how often is in tuning.ts.

export const SIGNALS = ['attack', 'coming', 'careful'] as const
export type SignalKind = (typeof SIGNALS)[number]
