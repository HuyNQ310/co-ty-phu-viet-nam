/** What a player opened over the board. */
const OPENED =
  "dialog[open], .tool-drawer, :popover-open:not([role='tooltip'])";

/** Whether the player is busy with something else than the board. */
export const somethingOpen = () => document.querySelector(OPENED) !== null;
