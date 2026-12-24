import { describe, expect, it } from 'vitest';
import { ObjectPool } from '../../src/util/ObjectPool';

function makePool() {
  let created = 0;
  const destroyed: number[] = [];
  const pool = new ObjectPool<{ id: number; hidden: boolean }>({
    create: () => ({ id: ++created, hidden: false }),
    onRelease: (o) => {
      o.hidden = true;
    },
    destroy: (o) => destroyed.push(o.id),
  });
  return { pool, destroyed, created: () => created };
}

describe('ObjectPool', () => {
  it('reuses released objects instead of creating more', () => {
    const { pool, created } = makePool();
    const a = pool.acquire();
    pool.release(a);
    expect(a.hidden).toBe(true);
    expect(pool.acquire()).toBe(a);
    expect(created()).toBe(1);
  });

  it('never hands the same object out twice after a double release', () => {
    const { pool } = makePool();
    const a = pool.acquire();
    pool.release(a);
    pool.release(a);
    expect(pool.freeCount).toBe(1);
    expect(pool.acquire()).not.toBe(pool.acquire());
  });

  it('destroys live and free objects', () => {
    const { pool, destroyed } = makePool();
    const a = pool.acquire();
    pool.acquire();
    pool.release(a);
    pool.destroyAll();
    expect(destroyed.sort()).toEqual([1, 2]);
    expect(pool.liveCount + pool.freeCount).toBe(0);
  });
});
