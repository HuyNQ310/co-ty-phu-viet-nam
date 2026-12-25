/* Lazy match chunk loader and idle prefetcher.
   Adapted from Polytour (Apache-2.0); see NOTICE. */

let view: Promise<typeof import("./ui/MatchView.js")> | undefined;
let pauseMenu: Promise<typeof import("./ui/PauseMenu.js")> | undefined;

/**
 * The match's own interface, asked for once. A browser never asks again for a
 * module it could not fetch, and a second try can find one without its styles:
 * only a new page repairs that.
 */
export function loadMatchView() {
  view ??= import("./ui/MatchView.js");
  return view;
}

/** Shared lazy loader for the pause and settings dialog chunk. */
export function loadPauseMenu() {
  pauseMenu ??= import("./ui/PauseMenu.js");
  return pauseMenu;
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
    await loadPauseMenu();
    await idle();
    const { MATCH_PICTURES } = await loadMatchView();
    for (const url of MATCH_PICTURES) {
      await idle();
      await fetchPicture(url);
    }
  })().catch(() => {
    started = false;
  });
}
