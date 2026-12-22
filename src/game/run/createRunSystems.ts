import type Phaser from 'phaser';
import { RUN_SEED_KEY } from '../../debug/debugOverlay';
import { getDebugParams, isAssistedRun } from '../../debug/debugParams';
import { Rng } from '../../sim/rng';
import { RunClock } from '../../sim/RunClock';
import { addPlayerVisual, type PlayerVisual } from '../characters/playerShape';
import { ChestManager } from '../chests/ChestManager';
import { GAME_WIDTH, playerY } from '../constants';
import { EnemyManager } from '../enemies/EnemyManager';
import { DamageNumbers } from '../fx/damageNumbers';
import { GateManager } from '../gates/GateManager';
import {
  getBossOutgoingDamageMult,
  getChestSpawnDelayMult,
  getEffectiveCharacter,
  getEffectiveWeapon,
  getGatePotencyMult,
  getInitialPowerRerolls,
  getRevivesPerRun,
  getSoulIncomeMult,
} from '../meta/effective';
import { loadMeta } from '../meta/save';
import { PowerRuntime } from '../powers/PowerRuntime';
import { drawRoad } from '../road';
import { ProjectileManager } from '../weapons/projectiles';
import { WeaponRuntime } from '../weapons/runtime';
import type { WeaponDefinition } from '../weapons/types';
import { createGateEffects } from './gateEffects';
import type { Loadout } from './loadout';
import { PlayerState } from './PlayerState';
import type { RunContext } from './RunContext';
import { RunEarnings } from './RunEarnings';
import { RunProgression } from './RunProgression';

export interface RunSystems {
  readonly context: RunContext;
  readonly progression: RunProgression;
  readonly earnings: RunEarnings;
  readonly player: PlayerState;
  readonly hero: PlayerVisual;
  readonly weapon: WeaponDefinition;
  readonly weaponRuntime: WeaponRuntime;
  readonly projectiles: ProjectileManager;
  readonly enemies: EnemyManager;
  readonly gates: GateManager;
  readonly chests: ChestManager;
  readonly powers: PowerRuntime;
  revivesLeft: number;
  destroy(): void;
}

/** Builds everything one run needs from the save, the loadout and any debug link. */
export function createRunSystems(
  scene: Phaser.Scene,
  loadout: Loadout,
  onChestDestroyed: () => void,
): RunSystems {
  const debug = getDebugParams();
  const meta = loadMeta();
  const seed = debug.seed ?? Math.floor(Math.random() * 2 ** 32);
  scene.registry.set(RUN_SEED_KEY, seed);
  const context: RunContext = { clock: new RunClock(debug.startMs), rng: new Rng(seed) };

  const character = getEffectiveCharacter(loadout.characterId, meta);
  const player = new PlayerState(character, context.clock, debug.godMode);
  const weapon = getEffectiveWeapon(loadout.weaponId, meta);

  drawRoad(scene);
  const hero = addPlayerVisual(scene, loadout.characterId, GAME_WIDTH / 2, playerY());

  const bossDamageMult = getBossOutgoingDamageMult(meta);
  const damageNumbers = new DamageNumbers(scene);
  const projectiles = new ProjectileManager(scene);
  const weaponRuntime = new WeaponRuntime(weapon, projectiles, context);
  const enemies = new EnemyManager(scene, context, damageNumbers);
  enemies.setBossOutgoingDamageMult(bossDamageMult);
  const powers = new PowerRuntime(scene, context, enemies, damageNumbers, {
    initialRerolls: getInitialPowerRerolls(meta),
    bossOutgoingDamageMult: bossDamageMult,
  });
  for (const [id, level] of debug.powers) {
    for (let i = 0; i < level; i++) powers.incrementPower(id);
  }
  const chests = new ChestManager(
    scene,
    context,
    { onChestDestroyed },
    { spawnDelayMult: getChestSpawnDelayMult(meta) },
  );
  const gateEffects = createGateEffects(player, weaponRuntime, getGatePotencyMult(meta));
  const gates = new GateManager(scene, context, gateEffects);

  return {
    context,
    progression: new RunProgression(debug.startMs),
    earnings: new RunEarnings(meta.souls, getSoulIncomeMult(meta), !isAssistedRun(debug)),
    player,
    hero,
    weapon,
    weaponRuntime,
    projectiles,
    enemies,
    gates,
    chests,
    powers,
    revivesLeft: getRevivesPerRun(meta),
    destroy() {
      powers.destroy();
      projectiles.destroy();
      enemies.destroy();
      chests.destroy();
      gates.destroy();
      damageNumbers.destroy();
    },
  };
}
