export interface ObjectPoolHooks<T> {
  create(): T;
  /** Runs on release: hide the object and drop anything it holds (tweens, references). */
  onRelease(item: T): void;
  destroy(item: T): void;
}

/**
 * Reuses objects instead of creating and destroying them. The pool knows nothing about their
 * state: whoever calls `acquire` must set **every** field it relies on, because the object still
 * carries its previous life.
 */
export class ObjectPool<T> {
  private readonly free: T[] = [];
  private readonly live = new Set<T>();

  constructor(private readonly hooks: ObjectPoolHooks<T>) {}

  get liveCount(): number {
    return this.live.size;
  }

  get freeCount(): number {
    return this.free.length;
  }

  acquire(): T {
    const item = this.free.pop() ?? this.hooks.create();
    this.live.add(item);
    return item;
  }

  /** Releasing something twice (or something foreign) is ignored, so it can't be handed out twice. */
  release(item: T): void {
    if (!this.live.delete(item)) return;
    this.hooks.onRelease(item);
    this.free.push(item);
  }

  /** Destroys everything, in use or not. The pool stays usable but empty. */
  destroyAll(): void {
    for (const item of [...this.live, ...this.free]) {
      this.hooks.destroy(item);
    }
    this.live.clear();
    this.free.length = 0;
  }
}
