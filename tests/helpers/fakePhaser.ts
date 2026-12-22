import type Phaser from 'phaser';

/**
 * Just enough Phaser for the legacy systems to run in Node. Phaser itself needs a browser on
 * import, so tests that touch these systems start with:
 * `vi.mock('phaser', async () => (await import('../helpers/fakePhaser')).phaserModule);`
 */
class Rectangle {
  constructor(
    public x = 0,
    public y = 0,
    public width = 0,
    public height = 0,
  ) {}
  get left(): number {
    return this.x;
  }
  get right(): number {
    return this.x + this.width;
  }
  get top(): number {
    return this.y;
  }
  get bottom(): number {
    return this.y + this.height;
  }
  static Overlaps(a: Rectangle, b: Rectangle): boolean {
    return a.left <= b.right && b.left <= a.right && a.top <= b.bottom && b.top <= a.bottom;
  }
}

export const phaserModule = {
  default: {
    Math: { Clamp: (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v)) },
    Geom: { Rectangle },
  },
};

/** Centered box with the chainable setters the systems use. */
export class FakeObject {
  text = '';
  alpha = 1;
  scale = 1;
  rotation = 0;
  visible = true;
  active = true;
  destroyed = false;
  isStroked = false;

  constructor(
    public x = 0,
    public y = 0,
    public width = 0,
    public height = 0,
    public fillColor = 0,
  ) {}

  getBounds(): Rectangle {
    const w = this.width * this.scale;
    const h = this.height * this.scale;
    return new Rectangle(this.x - w / 2, this.y - h / 2, w, h);
  }
  setPosition(x: number, y: number): this {
    return Object.assign(this, { x, y });
  }
  setSize(width: number, height: number): this {
    return Object.assign(this, { width, height });
  }
  setFillStyle(fillColor: number): this {
    return Object.assign(this, { fillColor });
  }
  setStrokeStyle(width?: number): this {
    return Object.assign(this, { isStroked: width !== undefined });
  }
  setAlpha(alpha: number): this {
    return Object.assign(this, { alpha });
  }
  setScale(scale: number): this {
    return Object.assign(this, { scale });
  }
  setRotation(rotation: number): this {
    return Object.assign(this, { rotation });
  }
  setVisible(visible: boolean): this {
    return Object.assign(this, { visible });
  }
  setActive(active: boolean): this {
    return Object.assign(this, { active });
  }
  setText(text: string): this {
    return Object.assign(this, { text });
  }
  setDepth(): this {
    return this;
  }
  setOrigin(): this {
    return this;
  }
  destroy(): void {
    this.destroyed = true;
  }
}

export interface FakeTween {
  readonly targets: FakeObject;
  readonly onComplete?: () => void;
}

export class FakeScene {
  readonly created: FakeObject[] = [];
  tweens = {
    running: [] as FakeTween[],
    add: (tween: FakeTween): void => {
      this.tweens.running.push(tween);
    },
    killTweensOf: (target: FakeObject): void => {
      this.tweens.running = this.tweens.running.filter((t) => t.targets !== target);
    },
  };

  private readonly listeners = new Map<string, ((payload: unknown) => void)[]>();
  readonly events = {
    on: (name: string, fn: (payload: unknown) => void): void => {
      this.listeners.set(name, [...(this.listeners.get(name) ?? []), fn]);
    },
    off: (): void => {},
    emit: (name: string, payload: unknown): void => {
      for (const fn of this.listeners.get(name) ?? []) fn(payload);
    },
  };

  readonly add = {
    rectangle: (x: number, y: number, w: number, h: number, color = 0): FakeObject =>
      this.track(new FakeObject(x, y, w, h, color)),
    circle: (x: number, y: number, r: number, color = 0): FakeObject =>
      this.track(new FakeObject(x, y, r * 2, r * 2, color)),
    text: (x: number, y: number): FakeObject => this.track(new FakeObject(x, y)),
    graphics: (): unknown =>
      new Proxy({}, { get: (_target, _name, self) => (): unknown => self as unknown }),
  };

  /** The systems are typed against the real scene but only use the parts above. */
  asScene(): Phaser.Scene {
    return this as unknown as Phaser.Scene;
  }

  private track(object: FakeObject): FakeObject {
    this.created.push(object);
    return object;
  }
}
