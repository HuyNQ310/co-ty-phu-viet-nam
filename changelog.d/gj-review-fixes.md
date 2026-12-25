### Added

- Showed each active player's turn-order number on their corner medallion across
  all desktop and mobile layouts.

### Fixed

- Added a retry and close prompt if the pause, settings, or help dialog fails
  to load, reloaded on retry so failed browser module fetches recover cleanly,
  and removed fallback delays when opening the match, pause, settings, or help
  screens.
- Anchored in-game room chat to the measured bottom-right player roster height
  so it stays above the upper player card across 8-seat layouts and quick-reply
  states, kept mobile player roster cards aligned without desktop corner offsets,
  and placed mobile speech and prison bubbles clear of player names and cash.
- Showed player status and active skill card tooltips in the top layer so
  decision prompts, overlays, and chat panels never paint over them, and
  collapsed excess mobile status badges into a `+n` indicator while keeping
  every active effect listed in the tooltip.
- Kept podium room chat clear of the portrait fullscreen button on medium
  screens and stopped chat quick replies from overlapping the victory banner on
  short desktop screens.
- Stopped `Escape` in game overlays, nested 3D landmark previews, and help cards
  from stealing focus or dismissing parent panels underneath.
- Kept compact status badges and landscape tags (kept cards, bot swaps, and
  player badges) visible on phones without crowding cash digits, prevented
  bot difficulty tags from overflowing player cards, and kept mobile player cards
  and prison badges spaced clearly apart.
- Adjusted crowded 8-seat skill card placement, mobile portrait banners,
  scoreboard button spacing, 1280px top-bar and corner card spacing, night-sky
  diagnostics contrast, accessible board rent text contrast, mobile podium
  stacking, podium room-chat positioning, and right-corner active turn badges so
  elements never overlap or overflow, and hid the weather label while the
  podium is shown.
- Cleared stale board selections between matches in the same room, kept pause
  countdown timers steady, and translated 6/8-seat accessible board titles.
