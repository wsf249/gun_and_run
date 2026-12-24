import { canGoBack, goBack, onBackChange } from './back';

/** The part of `window` that is needed. */
export interface BackWindow {
  readonly parent: unknown;
  readonly history: Pick<History, 'state' | 'pushState' | 'back'>;
  readonly navigator: { readonly userActivation?: { readonly hasBeenActive: boolean } };
  addEventListener(type: string, listener: () => void, options?: AddEventListenerOptions): void;
}

export interface BackActions {
  /** Null while nobody can say. */
  readonly canGoBack: () => boolean | null;
  readonly goBack: () => void;
  readonly onBackChange: (listener: () => void) => void;
}

const MARK = 'gunAndRunInside';

/**
 * Makes the back button of Android and of browsers do what Escape does. While there is something to
 * go back to, one extra entry lies on top of the page's history; the button takes that away instead
 * of the page. In the bare garage there is none, so there it leaves as usual.
 */
export function watchBackButton(page: BackWindow = window, actions: BackActions = { canGoBack, goBack, onBackChange }): void {
  // The history of a frame belongs to the page around it.
  if (page.parent !== page) return;
  const { history } = page;
  const isMarked = (): boolean => (history.state as { readonly [MARK]?: boolean } | null)?.[MARK] === true;
  let dropping = false;

  const settle = (): void => {
    const wanted = actions.canGoBack();
    // Until our own step back has arrived, the history still shows the old entry.
    if (dropping || wanted === null || wanted === isMarked()) return;
    try {
      if (isMarked()) {
        dropping = true;
        history.back();
      } else if (page.navigator.userActivation?.hasBeenActive !== false) {
        // Browsers skip entries made before the first tap, so those would do nothing.
        history.pushState({ [MARK]: true }, '');
      }
    } catch {
      // Then the button simply leaves the page.
      dropping = false;
    }
  };

  page.addEventListener('popstate', () => {
    const own = dropping;
    dropping = false;
    if (!own && !isMarked()) actions.goBack();
    settle();
  });
  for (const type of ['pointerup', 'touchend', 'keydown']) page.addEventListener(type, settle, { passive: true });
  actions.onBackChange(settle);
}
