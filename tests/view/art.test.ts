import { describe, expect, it } from 'vitest';
import { ALL_POWER_IDS, BOOSTS } from '../../src/sim/content/powers';
import { FRAMES, PROPS } from '../../src/view/sprint/frames';
import { LOOKS } from '../../src/view/sprint/looks';

interface Atlas {
  readonly frames: Record<string, unknown>;
  readonly meta: { readonly size: { readonly w: number; readonly h: number } };
}
const atlases = import.meta.glob<Atlas>('../../public/assets/sprint/*.json', { import: 'default', eager: true });
const atlas = (file: string): Atlas => atlases[`../../public/assets/sprint/${file}.json`]!;
const sorted = (names: Iterable<string>): string[] => [...names].sort();

describe('sprite sheets', () => {
  const sheets = [
    ...Object.entries(FRAMES),
    ...Object.entries(PROPS).map(([look, names]) => [`props-${look}`, names] as const),
  ];

  it.each(sheets)('%s holds exactly the frames the code can name, at a size every phone takes', (file, names) => {
    const { frames, meta } = atlas(file);
    expect(sorted(Object.keys(frames))).toEqual(sorted(names));
    expect(Math.max(meta.size.w, meta.size.h)).toBeLessThanOrEqual(2048);
  });

  it('never uses a name twice', () => {
    const all = Object.values(FRAMES).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it('has an icon for every power and boost', () => {
    const wanted = [...ALL_POWER_IDS.map((id) => `power_${id}`), ...Object.keys(BOOSTS).map((id) => `boost_${id}`)];
    expect(FRAMES.menu).toEqual(expect.arrayContaining(wanted));
  });

  it.each(Object.keys(LOOKS) as (keyof typeof LOOKS)[])('%s uses its own props, an odd number of them', (look) => {
    const { props } = LOOKS[look];
    expect(PROPS[look]).toEqual(expect.arrayContaining([...props]));
    expect(props.length % 2).toBe(1);
  });
});
