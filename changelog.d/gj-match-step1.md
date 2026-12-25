### Changed

- Loaded the match interface on demand and began preloading it while waiting in
  a room lobby so starting a match transitions smoothly while keeping the
  initial home and lobby payload light.

### Fixed

- Added a retry and leave prompt if a match view resource fails to download,
  preventing a blank screen when starting, reconnecting to, or watching a match.
