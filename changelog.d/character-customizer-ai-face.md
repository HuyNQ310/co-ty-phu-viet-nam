<!-- bump: minor -->

### Added

- Standalone Character Customizer modal accessible directly from the Welcome screen and from your own or local seats in the Lobby, with a 360-degree live 3D preview and FR/EN/VI labels.
- Seven themed 3D and 2D character sets (Boss Baby, Anya, Naruto, Son Goku, Luffy, Conan, Doraemon) alongside the Classic set, with per-set preset proportions, live Height/Build/Head-size sliders, a Default reset, and a headgear toggle.
- Self-hosted AI face cutout using `@mediapipe/tasks-vision` (`selfie_multiclass_256x256.tflite`) with a one-tap manual Oval crop fallback, live pan/zoom/rotate controls, bounded WebP/PNG export (`<= 32 KiB`), and `localStorage` persistence.
- Online appearance and avatar binary sync across the room (`PROTOCOL_VERSION = 13`, REST `/api/rooms/:roomCode/avatar`, WebSocket `appearance`, and Durable Object SQLite storage), rendering custom faces as 3D bobbleheads on the board and in 2D player portraits.
