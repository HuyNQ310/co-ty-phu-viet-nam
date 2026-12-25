### Added

- Showed each active player's turn-order number on their corner medallion across
  all desktop and mobile layouts.

### Fixed

- Added a retry and close prompt if the pause or settings dialog fails to load,
  cleared failed chunk caches so retrying succeeds without refreshing, and
  removed fallback delays when opening the match, pause, settings, or help
  screens.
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
