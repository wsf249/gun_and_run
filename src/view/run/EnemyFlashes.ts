import type { RunEvent } from '../../sim/run/events';
import { DEBRIS, type Effects, type Spot } from './Effects';
import { COLORS } from '../art/palette';
import type { Projection } from './Projection';

/** How long a moment holds the picture still. */
const HOLD_MS = { vehicle: 80, plate: 50, part: 130, dying: 200, defeated: 150 } as const;
const DEFLECT_PAUSE_MS = 45;

/** Plays the moments of vehicles, hazards and bosses. */
export class EnemyFlashes {
  private deflectMs = 0;

  constructor(
    private readonly projection: Projection,
    private readonly effects: Effects,
    private readonly hold: (ms: number) => void,
  ) {}

  update(dtMs: number): void {
    this.deflectMs = Math.max(0, this.deflectMs - dtMs);
  }

  /** Returns false for events that are about something else. */
  play(event: RunEvent): boolean {
    const { effects } = this;
    switch (event.type) {
      case 'vehicleDestroyed':
        this.explode(this.at(event), 150);
        this.hold(HOLD_MS.vehicle);
        return true;
      case 'vehicleHit':
        effects.jolt(1);
        effects.scatter(DEBRIS.vehicle, ...this.at({ x: event.x, z: Math.max(20, event.z) }), 7, 520);
        return true;
      case 'deflected': {
        if (this.deflectMs > 0) return true;
        this.deflectMs = DEFLECT_PAUSE_MS;
        const [x, y] = this.at(event);
        effects.ricochet(x, y);
        return true;
      }
      case 'plateBroken': {
        const [x, y] = this.at(event);
        effects.mark('shieldPlateHurt', x, y, 1, 520, -120);
        effects.scatter(DEBRIS.plate, x, y, 9, 560);
        effects.ring(x, y, 110, COLORS.armor, 280);
        effects.jolt(0.5);
        this.hold(HOLD_MS.plate);
        return true;
      }
      case 'chainSnapped': {
        const [from, to] = [this.at(event.left), this.at(event.right)];
        for (let i = 1; i < 8; i++) {
          const t = i / 8;
          effects.scatter(['chainLink'], from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, 2, 300);
        }
        effects.jolt(0.45);
        return true;
      }
      case 'drumBeat':
        effects.ring(...this.at(event), 150, COLORS.bad, 420);
        return true;
      case 'bombThrown':
        effects.glow(...this.at(event), 60, COLORS.warning, 160);
        return true;
      case 'bombLanded': {
        const at = this.at(event);
        effects.explode(...at, event.radius * 0.9, DEBRIS.vehicle, 4);
        effects.ring(...at, event.radius * 1.15, COLORS.warning, 300);
        effects.jolt(0.55);
        return true;
      }
      case 'bombShotDown':
        effects.explode(...this.at(event), 50);
        return true;
      case 'hazardHit': {
        const at = this.at({ x: event.x, z: Math.max(0, event.z) });
        if (event.what === 'mine') effects.explode(...at, 80, DEBRIS.vehicle, 4);
        else effects.scatter(event.what === 'barrier' ? DEBRIS.barricade : DEBRIS.vehicle, ...at, 8, 480);
        effects.jolt(0.8);
        return true;
      }
      case 'hazardDestroyed':
        effects.explode(...this.at(event), event.what === 'mine' ? 45 : 90, DEBRIS.vehicle, event.what === 'mine' ? 2 : 9);
        return true;
      case 'charging': {
        const [x, y] = [this.projection.x(event.x, 500), this.projection.y(500)];
        effects.jolt(0.35);
        for (let i = 0; i < 4; i++) effects.dust(x + (Math.random() - 0.5) * 120, y, 2.2, 160, 0.4);
        return true;
      }
      case 'bossEntered':
        effects.jolt(0.8);
        return true;
      case 'bossExposed':
        effects.ring(...this.at(event), 170, COLORS.white, 320);
        return true;
      case 'bossSlammed': {
        const [x, y] = this.at({ x: event.x, z: Math.max(10, event.z) });
        effects.jolt(1);
        effects.ring(x, y, 230, COLORS.enemyLight, 340);
        for (let i = 0; i < 9; i++) effects.dust(x + (i - 4) * 34, y + 10, 2.6, 60, 0.5);
        return true;
      }
      case 'bossPartLost': {
        const at = this.at(event);
        this.explode(at, 200);
        effects.scatter(DEBRIS.vehicle, ...at, 14, 780);
        this.hold(HOLD_MS.part);
        return true;
      }
      case 'bossDying':
        effects.glow(...this.at(event), 330, COLORS.white, 420);
        effects.jolt(1);
        this.hold(HOLD_MS.dying);
        return true;
      case 'bossDefeated':
        this.finish(this.at(event));
        return true;
      case 'warning':
      case 'vehicleArrived':
      case 'enemyShot':
      case 'packLeapt':
        return true;
      default:
        return false;
    }
  }

  /** The last and largest explosion hides the wreck as it goes. */
  private finish([x, y]: Spot): void {
    const { effects } = this;
    effects.explode(x, y, 230, DEBRIS.vehicle, 22);
    for (const [dx, dy] of [[-110, 40], [115, -30], [-60, -110], [70, 100]] as const) effects.explode(x + dx, y + dy, 120, DEBRIS.vehicle, 6);
    effects.ring(x, y, 420, COLORS.white, 520);
    effects.ring(x, y, 300, COLORS.enemyLight, 640);
    effects.glow(x, y, 420, COLORS.white, 380);
    effects.jolt(1);
    this.hold(HOLD_MS.defeated);
  }

  private explode([x, y]: Spot, radius: number): void {
    this.effects.explode(x, y, radius * 0.75, DEBRIS.vehicle, 14);
    this.effects.ring(x, y, radius, COLORS.enemyLight);
    this.effects.jolt(1);
  }

  private at({ x, z }: { readonly x: number; readonly z: number }): Spot {
    return [this.projection.x(x, z), this.projection.y(z)];
  }
}
