import type { PackKind } from '../../src/sim/content/enemies';
import type { GatePair, GateSide } from '../../src/sim/run/Gates';
import { applyGate } from '../../src/sim/run/gateMath';
import type { RunEvent } from '../../src/sim/run/events';
import type { Run } from '../../src/sim/run/Run';

/** A gate that went up within this time before it was reached was still rising. */
const STILL_RISING_MS = 900;

export interface GateRecord {
  /** The side taken promised more than the other when the pair came into sight; null for a tie. */
  readonly firstBetter: boolean | null;
  /** An add gate: what it said at first and what it gave. Null for the other kinds. */
  readonly add: { readonly from: number; readonly to: number; readonly rising: boolean } | null;
}

export type PackFate = 'shot' | 'fought' | 'avoided';

export interface PackRecord {
  readonly kind: PackKind;
  readonly fate: PackFate;
  /** Of the raiders that were left when it came to the squad, those that ran into it. */
  readonly met: number;
}

export interface Choices {
  readonly gates: readonly GateRecord[];
  readonly crates: { readonly seen: number; readonly broken: number; readonly crashed: number };
  readonly packs: readonly PackRecord[];
}

interface Seen {
  readonly better: GateSide | null;
  readonly from: Readonly<Record<GateSide, number | null>>;
  readonly raisedMs: Record<GateSide, number>;
}

/** What a run made of its gates, crates and packs. Give both ears to `playRun`. */
export function watchChoices(): { onStep: (run: Run) => void; onEvent: (event: RunEvent) => void; result: () => Choices } {
  const pairs = new Map<number, Seen>();
  const gates: GateRecord[] = [];
  const crates = new Set<number>();
  const packs = new Map<number, { kind: PackKind; fate: PackFate; met: number }>();
  let broken = 0;
  let crashed = 0;
  let nowMs = 0;

  const look = (run: Run, pair: GatePair): Seen => {
    const [left, right] = [run.gates.valueOf(pair.left), run.gates.valueOf(pair.right)];
    const [a, b] = [applyGate(left, run.squad.count), applyGate(right, run.squad.count)];
    const amount = (value: typeof left): number | null => (value.op === 'add' ? value.amount : null);
    return { better: a === b ? null : a > b ? 'left' : 'right', from: { left: amount(left), right: amount(right) }, raisedMs: { left: -Infinity, right: -Infinity } };
  };

  return {
    onStep: (run) => {
      nowMs = run.timeMs;
      for (const pair of run.gates.list) if (!pairs.has(pair.id)) pairs.set(pair.id, look(run, pair));
      for (const { id } of run.crates.list) crates.add(id);
      // What bosses send can't be told from what the road brings, but fights aren't about dodging.
      if (run.bosses.fight !== null) return;
      for (const { id, variant, inContact, stance } of run.packs.list) {
        if (stance === 'passing') continue;
        const record = packs.get(id) ?? { kind: variant, fate: 'avoided', met: 0 };
        if (inContact && record.fate !== 'fought') Object.assign(record, { fate: 'fought', met: 1 });
        packs.set(id, record);
      }
    },
    onEvent: (event) => {
      if (event.type === 'crateBroken') broken += 1;
      else if (event.type === 'crateCrashed') crashed += 1;
      else if (event.type === 'gateCharged') {
        const seen = pairs.get(event.id);
        if (seen !== undefined) seen.raisedMs[event.side] = nowMs;
      } else if (event.type === 'packParted') {
        const record = packs.get(event.id);
        const past = (event.left?.count ?? 0) + (event.right?.count ?? 0);
        if (record !== undefined) Object.assign(record, { fate: 'fought', met: event.met / (event.met + past) });
      } else if (event.type === 'packBeaten') {
        const record = packs.get(event.id);
        if (record?.fate === 'avoided') record.fate = 'shot';
      } else if (event.type === 'gatePassed') {
        const seen = pairs.get(event.id);
        if (seen === undefined) return;
        const from = seen.from[event.side];
        gates.push({
          firstBetter: seen.better === null ? null : seen.better === event.side,
          add: from === null || event.value.op !== 'add' ? null : { from, to: event.value.amount, rising: nowMs - seen.raisedMs[event.side] < STILL_RISING_MS },
        });
      }
    },
    result: () => ({ gates, crates: { seen: crates.size, broken, crashed }, packs: [...packs.values()] }),
  };
}
