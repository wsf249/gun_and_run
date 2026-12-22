import { MORTAR_FLIGHT_MS } from '../content/powers';
import { SIM_STEP_MS } from '../FixedStep';
import { GUN_RANGE, type Point } from '../geometry';
import type { Combat, Foe } from './Combat';
import type { PowerBook } from './PowerBook';
import type { RunContext } from './RunContext';
import type { Soldiers } from './Soldiers';

const SPLIT_SHELL_SPREAD = 90;
/** After finding nothing to aim at, look again this soon rather than waiting a full turn. */
const RETRY_MS = 120;

interface Shell extends Point {
  landsAtMs: number;
}

/** Powers that act by themselves. Those that only change a number are read where it is used. */
export class PowerEffects {
  private killCarry = 0;
  private teslaWaitMs = 0;
  private mortarWaitMs = 0;
  private readonly shells: Shell[] = [];

  constructor(
    private readonly ctx: RunContext,
    private readonly powers: PowerBook,
    private readonly combat: Combat,
    private readonly soldiers: Soldiers,
  ) {}

  onKills(count: number): void {
    const recruiter = this.powers.tier('recruiter');
    if (recruiter === null) return;
    this.killCarry += count;
    const recruits = Math.floor(this.killCarry / recruiter.kills);
    this.killCarry -= recruits * recruiter.kills;
    this.soldiers.gain(recruits, 'recruiter');
  }

  onVehicleDestroyed(): void {
    this.soldiers.gain(this.powers.tier('recruiter')?.eliteBonus ?? 0, 'recruiter');
  }

  onFallen(count: number, x: number, z: number): void {
    const stand = this.powers.tier('last_stand');
    if (stand === null) return;
    this.combat.blast({ x, z }, stand.radius, stand.damage * count, 'last_stand', stand.slowMs);
    this.ctx.emit({ type: 'explosion', x, z, radius: stand.radius, source: 'last_stand' });
  }

  step(dtMs: number): void {
    this.stepTesla(dtMs);
    this.stepMortar(dtMs);
    while (this.shells.length > 0 && this.shells[0]!.landsAtMs <= this.ctx.clock.nowMs) {
      this.land(this.shells.shift()!);
    }
  }

  private stepTesla(dtMs: number): void {
    const tesla = this.powers.tier('tesla_coil');
    if (tesla === null) return;
    this.teslaWaitMs -= dtMs;
    if (this.teslaWaitMs > 0) return;
    const foes = this.combat.foesWithin(GUN_RANGE);
    const line = this.combat.barricades.list[0];
    this.teslaWaitMs = tesla.everyMs;
    if (foes.length > 0) {
      const struck = foes.slice(0, tesla.targets);
      // With fewer foes than bolts the rest strike the same ones again.
      for (let i = 0; i < tesla.targets; i++) {
        this.combat.strike(struck[i % struck.length]!, tesla.damage, 'tesla_coil', tesla.stunMs);
      }
      this.ctx.emit({ type: 'teslaStrike', points: struck.map(({ body }) => ({ x: body.x, z: body.z })) });
    } else if (line !== undefined && line.z < GUN_RANGE) {
      this.combat.barricades.damage(line, tesla.damage * tesla.targets, 'tesla_coil');
      this.ctx.emit({ type: 'teslaStrike', points: [{ x: 0, z: line.z }] });
    } else {
      this.teslaWaitMs = RETRY_MS;
    }
  }

  private stepMortar(dtMs: number): void {
    const mortar = this.powers.tier('mortar_crew');
    if (mortar === null) return;
    this.mortarWaitMs -= dtMs;
    if (this.mortarWaitMs > 0) return;
    const target = this.mortarTarget();
    if (target === null) {
      this.mortarWaitMs = RETRY_MS;
      return;
    }
    this.mortarWaitMs = mortar.everyMs;
    for (let i = 0; i < mortar.shells; i++) {
      const x = target.x + (i - (mortar.shells - 1) / 2) * SPLIT_SHELL_SPREAD;
      this.shells.push({ x, z: target.z, landsAtMs: this.ctx.clock.nowMs + MORTAR_FLIGHT_MS });
      this.ctx.emit({ type: 'mortarFired', x, z: target.z, flightMs: MORTAR_FLIGHT_MS });
    }
  }

  /** The biggest crowd, led by how far it will have come when the shell lands. */
  private mortarTarget(): Point | null {
    const weight = (foe: Foe): number => (foe.kind === 'pack' ? foe.body.count : 6);
    const foes = this.combat.foesWithin(GUN_RANGE);
    const lead = (body: { z: number; prevZ: number }): number =>
      Math.max(0, body.z + ((body.z - body.prevZ) * MORTAR_FLIGHT_MS) / SIM_STEP_MS);
    if (foes.length > 0) {
      const { body } = foes.reduce((a, b) => (weight(b) > weight(a) ? b : a));
      return { x: body.x, z: lead(body) };
    }
    const line = this.combat.barricades.list[0];
    return line !== undefined && line.z < GUN_RANGE ? { x: 0, z: lead(line) } : null;
  }

  private land(shell: Shell): void {
    const mortar = this.powers.tier('mortar_crew');
    if (mortar === null) return;
    this.combat.blast(shell, mortar.radius, mortar.damage, 'mortar_crew');
    this.ctx.emit({ type: 'explosion', x: shell.x, z: shell.z, radius: mortar.radius, source: 'mortar_crew' });
  }
}
