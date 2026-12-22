import { DEFAULT_CHARACTER_ID, isCharacterId } from '../characters/definitions';
import type { CharacterId } from '../characters/types';
import { DEFAULT_WEAPON_ID, isWeaponId } from '../weapons/definitions';
import type { WeaponId } from '../weapons/types';

/** Scene data handed between Title, Store and Game. */
export interface Loadout {
  readonly characterId: CharacterId;
  readonly weaponId: WeaponId;
}

/** Fills gaps and replaces unknown ids with the defaults. */
export function resolveLoadout(data?: Partial<Loadout>): Loadout {
  const { characterId, weaponId } = data ?? {};
  return {
    characterId:
      characterId !== undefined && isCharacterId(characterId) ? characterId : DEFAULT_CHARACTER_ID,
    weaponId: weaponId !== undefined && isWeaponId(weaponId) ? weaponId : DEFAULT_WEAPON_ID,
  };
}
