/* Lazy match chunk loader and idle prefetcher.
   Adapted from Polytour (Apache-2.0); see NOTICE. */

type MatchViewModule = typeof import("./ui/MatchView.js");
type PauseMenuModule = typeof import("./ui/PauseMenu.js");
type HelpDialogModule = typeof import("./ui/HelpDialog.js");

let view: Promise<MatchViewModule> | undefined;
let viewLoaded: MatchViewModule | undefined;
let pauseMenu: Promise<PauseMenuModule> | undefined;
let pauseMenuLoaded: PauseMenuModule | undefined;
let helpDialog: Promise<HelpDialogModule> | undefined;
let helpDialogLoaded: HelpDialogModule | undefined;

/** Returns the already-loaded MatchView component, or null if still loading. */
export function loadedMatchView() {
  return viewLoaded?.default ?? null;
}

/**
 * The match's own interface, asked for once. A browser never asks again for a
 * module it could not fetch, and a second try can find one without its styles:
 * only a new page repairs that.
 */
export function loadMatchView() {
  view ??= import("./ui/MatchView.js")
    .then((mod) => {
      viewLoaded = mod;
      return mod;
    })
    .catch((error) => {
      view = undefined;
      throw error;
    });
  return view;
}

/** Returns the already-loaded PauseMenu component, or null if still loading. */
export function loadedPauseMenu() {
  return pauseMenuLoaded?.default ?? null;
}

/** Shared lazy loader for the pause and settings dialog chunk. */
export function loadPauseMenu() {
  pauseMenu ??= import("./ui/PauseMenu.js")
    .then((mod) => {
      pauseMenuLoaded = mod;
      return mod;
    })
    .catch((error) => {
      pauseMenu = undefined;
      throw error;
    });
  return pauseMenu;
}

/** Returns the already-loaded HelpDialog component, or null if still loading. */
export function loadedHelpDialog() {
  return helpDialogLoaded?.default ?? null;
}

/** Lazy loader for the HelpDialog chunk. */
export function loadHelpDialog() {
  helpDialog ??= import("./ui/HelpDialog.js")
    .then((mod) => {
      helpDialogLoaded = mod;
      return mod;
    })
    .catch((error) => {
      helpDialog = undefined;
      throw error;
    });
  return helpDialog;
}

const pictures: HTMLImageElement[] = [];

function fetchPicture(url: string) {
  return new Promise<unknown>((resolve) => {
    const image = new Image();
    image.fetchPriority = "low";
    image.onload = resolve;
    image.onerror = resolve;
    image.src = url;
    pictures.push(image);
  });
}

let started = false;

/** Preloads the match chunk and its pictures while the browser is idle. */
export function preloadMatch() {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  if (started || connection?.saveData) return;
  started = true;
  const idle = () =>
    new Promise<unknown>((resolve) => {
      if ("requestIdleCallback" in window)
        requestIdleCallback(resolve, { timeout: 500 });
      else setTimeout(resolve, 200);
    });
  void (async () => {
    await idle();
    const [, { MATCH_PICTURES }] = await Promise.all([
      loadPauseMenu(),
      loadMatchView(),
    ]);
    for (const url of MATCH_PICTURES) {
      await idle();
      await fetchPicture(url);
    }
  })().catch(() => {
    started = false;
  });
}
