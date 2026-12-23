import type { CarId } from '../sim/content/cars';
import { ROAD_HALF_WIDTH } from '../sim/geometry';
import type { RunEvent } from '../sim/run/events';
import type { Run } from '../sim/run/Run';
import { cuesFor } from './cues';
import type { Play } from './Mixer';
import type { Intensity } from './music';
import type { SoundId } from './patches';

export const GUNS: Readonly<Record<CarId, SoundId>> = {
  rustbucket: 'gun_rustbucket', skitter: 'gun_skitter', mule: 'gun_mule', longhorn: 'gun_longhorn', nomad: 'gun_nomad',
};
/** Share of health at which the alarm goes, and at which it may go again. */
const ALARM_BELOW = 0.3;
const ALARM_AGAIN_ABOVE = 0.45;
/** A crowd's fire is a little louder than a handful's. */
const crowdGain = (soldiers: number): number => Math.min(4, soldiers / 12);

/** Turns what happens in a run into sounds. Reads the run and never changes it. */
export class RunSounds {
  private carVolleys: number;
  private squadVolleys: number;
  private alarmReady = true;

  constructor(
    private readonly run: Run,
    private readonly play: (cue: Play) => void,
  ) {
    this.carVolleys = run.guns.carVolleys;
    this.squadVolleys = run.guns.squadVolleys;
  }

  /** For music in layers. */
  get intensity(): Intensity {
    const { fight } = this.run.bosses;
    if (this.run.phase === 'charging' || fight?.id === 'overlord') return 2;
    return fight === null ? 0 : 1;
  }

  hear(event: RunEvent): void {
    for (const cue of cuesFor(event)) this.play(cue);
  }

  /** Once a frame, for what is a state rather than an event. */
  update(): void {
    const { guns, car, squad, rule } = this.run;
    const pan = (car.x / ROAD_HALF_WIDTH) * 0.3;
    if (guns.carVolleys !== this.carVolleys) {
      this.carVolleys = guns.carVolleys;
      // Rounds that hit harder sound deeper.
      this.play({ sound: GUNS[car.definition.id], pan, pitch: 1 / (1 + (rule.damage - 1) * 0.12) });
    }
    if (guns.squadVolleys !== this.squadVolleys) {
      this.squadVolleys = guns.squadVolleys;
      this.play({ sound: 'squad', pan, gain: crowdGain(squad.soldiers) });
    }
    const health = car.health / car.maxHealth;
    if (health > ALARM_AGAIN_ABOVE) this.alarmReady = true;
    else if (health < ALARM_BELOW && health > 0 && this.alarmReady) {
      this.alarmReady = false;
      this.play({ sound: 'low_health' });
    }
  }
}
