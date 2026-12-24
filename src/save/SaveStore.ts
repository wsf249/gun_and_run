import { NEW_SAVE, readSave, type SaveData } from './SaveData';

export const SAVE_KEY = 'gun-and-run-save';
/** The first version of the game: characters and upgrades that no longer exist. */
export const OLD_SAVE_KEY = 'gun-and-run-meta-v1';
/** What everyone who had such a save starts with instead. */
export const OLD_SAVE_GIFT = 150;

/** The part of `localStorage` that is needed. Any call may throw. */
export interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * The player's save, kept in memory and written out on every change. Where the browser refuses to
 * store anything the game plays on with what is in memory.
 *
 * Two open tabs share one save: every change is made to whatever is stored at that moment, never to
 * an older copy, so neither tab can undo what the other has earned.
 */
export class SaveStore {
  private current: SaveData;
  private works = true;
  /** The stored text as this page last read or wrote it; anything else is from another tab. */
  private seen: string | null = null;

  /** Without `storage` nothing is ever read or written; `start` is for debug links. */
  constructor(
    private readonly storage: Storage | null,
    start: SaveData = NEW_SAVE,
  ) {
    this.current = start;
    if (storage !== null) this.load(storage);
  }

  get data(): SaveData {
    return this.current;
  }

  /** False when progress will be gone once the page closes. */
  get isKept(): boolean {
    return this.storage !== null && this.works;
  }

  /** Takes over what another tab has stored. Returns whether there was anything new. */
  refresh(): boolean {
    // What could not be written is only in memory, and worth more than an older copy.
    if (this.storage === null || !this.works) return false;
    let stored: string | null;
    try {
      stored = this.storage.getItem(SAVE_KEY);
    } catch {
      return false;
    }
    if (stored === null || stored === this.seen) return false;
    this.seen = stored;
    const other = parse(stored);
    if (other === null) return false;
    this.current = readSave(other);
    return true;
  }

  update(change: (save: SaveData) => SaveData): SaveData {
    this.refresh();
    const next = change(this.current);
    if (next !== this.current) {
      this.current = next;
      this.write();
    }
    return next;
  }

  /** A fresh start. Settings stay, and the garage opens rather than the first run. */
  reset(): void {
    this.update(({ settings }) => ({ ...NEW_SAVE, settings, started: true }));
  }

  private load(storage: Storage): void {
    let stored: string | null = null;
    let old: string | null = null;
    try {
      stored = storage.getItem(SAVE_KEY);
      old = storage.getItem(OLD_SAVE_KEY);
    } catch {
      this.works = false;
      return;
    }
    this.seen = stored;
    if (stored !== null) this.current = readSave(parse(stored));
    else if (old !== null) this.replaceOld(storage);
  }

  private replaceOld(storage: Storage): void {
    this.current = { ...NEW_SAVE, started: true, scrap: OLD_SAVE_GIFT, giftToExplain: OLD_SAVE_GIFT };
    this.write();
    if (!this.works) return;
    try {
      storage.removeItem(OLD_SAVE_KEY);
    } catch {
      // It is never read again once there is a new save.
    }
  }

  private write(): void {
    if (this.storage === null) return;
    try {
      const text = JSON.stringify(this.current);
      this.storage.setItem(SAVE_KEY, text);
      this.seen = text;
      this.works = true;
    } catch {
      this.works = false;
    }
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
