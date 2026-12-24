/**
 * The plain page that lies over the game while there is nothing to draw yet, and when a file can't
 * be had. It is part of `index.html`, so it needs neither the font nor any art.
 */
function parts(): { readonly cover: HTMLElement; readonly bar: HTMLElement; readonly words: HTMLElement; readonly again: HTMLButtonElement } | null {
  const cover = document.getElementById('cover');
  const bar = cover?.querySelector<HTMLElement>('.bar');
  const words = cover?.querySelector<HTMLElement>('[role=alert]');
  const again = cover?.querySelector('button');
  return cover && bar && words && again ? { cover, bar, words, again } : null;
}

/** The game draws its own doors from here on. */
export function liftCover(): void {
  const cover = parts()?.cover;
  if (cover !== undefined) cover.hidden = true;
}

/** Says that something could not be loaded, and waits for the player to try again. */
export function offerRetry(onRetry: () => void): void {
  const found = parts();
  if (found === null) return onRetry();
  const { cover, bar, words, again } = found;
  words.textContent = 'Some of the road could not be loaded. Is there a connection?';
  cover.className = 'stuck';
  bar.hidden = true;
  cover.hidden = words.hidden = again.hidden = false;
  again.onclick = () => {
    cover.hidden = true;
    onRetry();
  };
}
