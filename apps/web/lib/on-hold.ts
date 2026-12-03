/**
 * @file  apps/web/lib/on-hold.ts
 * @area  Pages
 * @what  Features on hold for this release (owner): hidden in the website, code, API and data kept. Edge, Rewind, Journal (3 Dec 2026: too complex for now); the live Market page and the report's Market context (3 Dec 2026: next release, pending the market-data redistribution licence). Remove an id to bring it back.
 */
export type HeldFeature = 'edge' | 'rewind' | 'journal' | 'market' | 'market-context';

export const ON_HOLD: ReadonlySet<string> = new Set<HeldFeature>(['edge', 'rewind', 'journal', 'market', 'market-context']);
