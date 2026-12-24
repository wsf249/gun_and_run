import { sampleCurve } from '../modes/types';
import type { RunContext } from './RunContext';

/** How tough and how costly things are at a moment of a run, in one place for the rules and the wiki. */
type Road = Pick<RunContext, 'mode' | 'toughness'>;

/** Of one raider. */
export const raiderHealth = ({ mode, toughness }: Road, atMs: number): number => sampleCurve(mode.raiderHealth, atMs) * toughness;

/** Rammers have exactly this, everything else on wheels a multiple of it. */
export const vehicleHealth = ({ mode, toughness }: Road, atMs: number): number => Math.round(sampleCurve(mode.vehicleHealth, atMs) * toughness);

export const crateHealth = ({ mode, toughness }: Road, atMs: number, tough = 1): number => Math.round(sampleCurve(mode.crateHealth, atMs) * Math.sqrt(toughness) * tough);

/** Soldiers that a blow costs, given what it costs where `harm` is 1. */
export const soldiersLost = (soldiers: number, harm: number): number => Math.round(soldiers * harm);
