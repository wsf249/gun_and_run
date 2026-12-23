/** Russo One, under the SIL Open Font License; see `public/assets/fonts/`. */
export const FONT = '"Russo One", system-ui, "Segoe UI", Arial, sans-serif';
const FILE = 'assets/fonts/russo-one.woff2';
/** Longer than any phone should need; after that the game starts with the system's own font. */
const PATIENCE_MS = 4000;

async function load(): Promise<void> {
  try {
    const face = new FontFace('Russo One', `url(${FILE}) format("woff2")`);
    document.fonts.add(await face.load());
  } catch {
    // The fallback is readable too.
  }
}

let loading: Promise<void> | null = null;

/** Text is painted into textures once, so nothing may be written before this is done. */
export function loadFont(): Promise<void> {
  loading ??= Promise.race([load(), new Promise<void>((done) => setTimeout(done, PATIENCE_MS))]);
  return loading;
}
