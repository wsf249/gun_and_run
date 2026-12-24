/** Numbers as players read them. */
import { UNITS_PER_METRE } from '../../../src/sim/run/Run';

const round = (value: number, places: number): string => String(Number(value.toFixed(places)));

/** Keeps a number and its unit on one line. */
export const GLUE = '\u00a0';

export const plain = (value: number): string => round(value, 2);
export const seconds = (ms: number): string => `${round(ms / 1000, 2)}${GLUE}s`;
export const metres = (units: number): string => `${round(units / UNITS_PER_METRE + 1e-9, 1)}${GLUE}m`;
export const percent = (share: number): string => `${round(share * 100, 1)}%`;
export const times = (factor: number): string => `×${round(factor, 2)}`;
export const count = (many: number, one: string, more = `${one}s`): string => `${many} ${many === 1 ? one : more}`;
