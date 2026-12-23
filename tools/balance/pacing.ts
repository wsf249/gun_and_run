import { SIM_STEP_MS } from '../../src/sim/FixedStep';
import type { Run } from '../../src/sim/run/Run';

/** Closer than this many seconds, a gate, pack or crate wants something from the player. */
const NEAR_S = 2.4;
/** More than this at once can't be read. */
const TOO_MANY = 5;

export interface Quiet {
  readonly ms: number;
  /** Time on the clock when it began. */
  readonly atMs: number;
}

export interface Pacing {
  /** Longest stretch with nothing to decide on. */
  readonly longest: Quiet;
  /** The same outside boss entrances and the calm after them. */
  readonly longestOnRoad: Quiet;
  /** When the first thing asked for a decision. */
  readonly firstMs: number;
  readonly quietShare: number;
  /** Share of the time with too much going on at once, and the most there ever was. */
  readonly crowdedShare: number;
  readonly most: number;
}

/** What wants an answer right now: things about to reach the car, warnings, raider vehicles and bosses. */
function asks(run: Run): number {
  const near = NEAR_S * run.mode.roadSpeed;
  const coming = (list: readonly { readonly z: number }[]): number => list.filter(({ z }) => z > 0 && z < near).length;
  const gates = run.gates.list.filter((pair) => pair.taken === null && pair.z < near).length;
  const charge = run.phase === 'charging' ? 1 : 0;
  const fight = run.bosses.fight?.phase === 'fighting' ? 1 : 0;
  // A row of mines or a wall with a gap is one thing to look at.
  const rows = new Set(run.hazards.list.filter(({ z }) => z > 0 && z < near).map(({ z }) => Math.round(z / 60))).size;
  const strikes = new Set(run.warnings.list.map(({ id }) => id >> 2)).size;
  const holding = [...run.shieldTrucks.list, ...run.bombers.list, ...run.drumTrucks.list].filter(({ z }) => z > 0 && z < 800).length;
  return gates + coming(run.packs.list) + coming(run.crates.list) + coming(run.chainPairs.list) / 2 + rows + strikes + holding + fight + charge;
}

/** Give `watch` to a run's `onStep` and read `result` at the end. */
export function watchPacing(): { watch: (run: Run) => void; result: () => Pacing } {
  let quiet = { ms: 0, atMs: 0, boss: false };
  let longest: Quiet = quiet;
  let longestOnRoad: Quiet = quiet;
  let [firstMs, quietMs, crowdedMs, allMs, most] = [-1, 0, 0, 0, 0];
  let calmUntilMs = 0;
  return {
    watch(run) {
      const { fight } = run.bosses;
      if (fight !== null) calmUntilMs = run.timeMs + 9000;
      const now = asks(run);
      allMs += SIM_STEP_MS;
      most = Math.max(most, now);
      if (now >= TOO_MANY) crowdedMs += SIM_STEP_MS;
      if (now > 0) {
        if (firstMs < 0) firstMs = run.timeMs;
        quiet = { ms: 0, atMs: run.timeMs, boss: false };
        return;
      }
      quietMs += SIM_STEP_MS;
      const boss = quiet.boss || run.timeMs < calmUntilMs;
      quiet = { ms: quiet.ms + SIM_STEP_MS, atMs: quiet.atMs, boss };
      if (quiet.ms > longest.ms) longest = quiet;
      if (!boss && firstMs >= 0 && quiet.ms > longestOnRoad.ms) longestOnRoad = quiet;
    },
    result: () => ({ longest, longestOnRoad, firstMs, quietShare: quietMs / allMs, crowdedShare: crowdedMs / allMs, most }),
  };
}
