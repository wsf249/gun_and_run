/**
 * What a wiki page holds, as plain data. Nothing here knows about markdown or about one game, so
 * the same records can be written out in another form later.
 */

/** A link to another page by its path, such as `cars/mule`. Shows that page's title unless `text` is given. */
export interface PageLink {
  readonly page: string;
  readonly text?: string;
}
export type Text = string | readonly (string | PageLink)[];

export interface Field {
  /** Lower case with underscores; stays the same whatever the label says. */
  readonly name: string;
  readonly label: string;
  /** Finished text, with its unit. */
  readonly value: Text;
}

export interface Table {
  readonly heading?: string;
  readonly intro?: Text;
  readonly head: readonly string[];
  readonly rows: readonly (readonly Text[])[];
}

export interface PageImage {
  /** Below the wiki's folder, such as `images/car_mule.png`. */
  readonly file: string;
  /** For those who can't see it. */
  readonly alt: string;
  /** In CSS pixels; the file itself is larger. */
  readonly width: number;
}

export interface PageRecord {
  /** The game's own id, or a name for a page about several things. */
  readonly id: string;
  readonly kind: string;
  /** Where it is, below the wiki's folder and without `.md`. */
  readonly path: string;
  readonly title: string;
  /** The answer in one line. Left out where people write it. */
  readonly summary?: Text;
  readonly image?: PageImage;
  readonly fields: readonly Field[];
  readonly notes: readonly Text[];
  readonly tables: readonly Table[];
  /** Said last, below the tables. */
  readonly closing?: Text;
  /** Ways on from here, at the foot of the page. */
  readonly links: readonly PageLink[];
  /** People write on this page as well, between what is said first and the tables. */
  readonly handwritten?: true;
  readonly categories: readonly string[];
}

/** For sentences with links in them: say`Not for the ${link('cars/nomad')}.` */
export function say(words: TemplateStringsArray, ...parts: readonly (string | number | Text | PageLink)[]): Text {
  return words.flatMap((word, i) => [word, ...(i < parts.length ? piecesOf(parts[i]!) : [])]);
}

export const link = (page: string, text?: string): PageLink => (text === undefined ? { page } : { page, text });

function piecesOf(part: string | number | Text | PageLink): readonly (string | PageLink)[] {
  if (typeof part === 'string' || typeof part === 'number') return [String(part)];
  return 'page' in part ? [part] : part;
}
