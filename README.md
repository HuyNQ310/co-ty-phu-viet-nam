# Cờ Tỷ Phú Việt Nam

Bản Việt hóa của [Polytour](https://github.com/Rusutsu-Studios/Polytour) do Rusutsu Studios phát triển. Mỗi ván có từ 2 đến 8 người. Bạn có thể mời bạn bè chơi trên trình duyệt hoặc thêm người chơi máy.

![Bàn cờ Việt Nam với các công trình và sân khấu Concert](docs/ban-co-viet-nam.png)

## Chơi trên điện thoại

Khi cầm dọc, danh sách người chơi nằm phía trên bàn. Xoay ngang để chuyển danh sách sang hai bên. Chụm hai ngón tay để thay đổi độ phóng đại. Giữ nút **Gieo** để tăng lực rồi thả tay. Chạm **Chat** để mở hoặc đóng trò chuyện.

## Bốn mùa trên bàn cờ

Xuân ở vòng 1–4, Hạ ở vòng 5–8, Thu ở vòng 9–12 và Đông ở vòng 13–16. Chu kỳ lặp lại từ vòng 17. Cây, sân cỏ và bầu trời chuyển màu theo mùa trên cả hai bản đồ. Mùa chỉ thay đổi hình ảnh, các sự kiện kinh tế vẫn theo luật của phòng.

## Chơi cùng bạn bè

1. Chọn bản đồ **Việt Nam** hoặc **Thế giới**, rồi chọn bàn 4 ghế (32 ô, 3D), 6 ghế (40 ô, 3D) hoặc 8 ghế (48 ô, 3D). Nhập biệt danh và chọn **Chơi** để mở phòng.
2. Bấm **Sao chép lời mời** và gửi liên kết cho bạn bè. Người nhận nhập tên rồi chọn **Tham gia**.
3. Chọn tên nhân vật có dấu bút chì dưới ảnh đại diện. Trong **Thẻ kỹ năng**, chọn một thẻ thưởng khi qua Xuất phát (tối đa 48.000). Nhân vật và thẻ có thể trùng, màu sở hữu phải khác nhau. Chủ phòng có thể chọn cho máy.
4. Dùng **Link xem trận** để mời người xem. Khán giả có thể trò chuyện và cổ vũ, không chiếm ghế và không được điều khiển ván đấu. Chủ phòng có thể tắt xem trận. Mỗi phòng có tối đa 30 khán giả cùng lúc.
5. Chủ phòng chọn **Bắt đầu**. Mọi người cần kết nối tới cùng một máy chủ.

## Luật trong phòng mới

- Thưởng khi qua Xuất phát nếu phòng có lương. Du khách nhận 40 nghìn, Mèo nhận 10 nghìn mỗi bất động sản, Thỏ nhận 20 nghìn mỗi vòng đã đi, Gấu nhận 15 nghìn mỗi thành phố có nhà. Thưởng tối đa 80 nghìn mỗi lần.
- Cúp điện kết thúc khi hết 3 vòng bàn, khi chủ qua Xuất phát 3 lần hoặc khi đất đổi chủ, tùy điều kiện nào đến trước. Bấm vào thành phố để xem thời điểm có điện lại. Trong lúc mất điện, thành phố không thu tiền thuê và tắt đèn Concert.
- Thời tiết thay đổi sau mỗi hai vòng. Hiệu ứng thời tiết chỉ minh họa, sự kiện bão vẫn giảm tiền thuê theo thông báo.
- Phòng đã tạo trước bản cập nhật giữ luật cũ.

## Điểm mới của bản Việt Nam

- Bản đồ có các địa danh Việt Nam, Hoàng Sa và Trường Sa. Nền ô đất phân biệt từng khu, còn nhà và đế công trình mang màu chủ sở hữu hiện tại.
- Nhấn giữ **Gieo** tối đa 1,2 giây để tăng lực. Lực mạnh làm xúc xắc bay và xoay nhanh hơn. Máy chủ vẫn quyết định kết quả ngẫu nhiên.
- Chọn nhân vật, trò chuyện ngay trên bàn cờ, gửi biểu cảm, xem Concert và chuyển giữa ngày và đêm.
- Khám phá 37 loại thẻ Cơ hội. Trước khi gieo, mở **Ngân hàng** để gửi tiết kiệm hoặc vay. Bỏ qua một ô đất trống để mở đấu giá.
- Cứ sau 3 đến 5 vòng, cả bàn nhận một trong 7 sự kiện. Hiệu ứng thay đổi tiền thuê và giá đất kéo dài một vòng.

## Chạy bản Việt Nam trên máy

Cài Node.js 24 và pnpm theo phiên bản trong [package.json](package.json). Trong Bash, chạy các lệnh sau.

```bash
git clone https://github.com/Thuytien4325/co-ty-phu-viet-nam.git
cd co-ty-phu-viet-nam
pnpm install
VITE_VIETNAM_EDITION=1 pnpm dev
```

Mở địa chỉ mà Vite hiển thị. Trong PowerShell, đặt `$env:VITE_VIETNAM_EDITION="1"` trước khi chạy `pnpm dev`. Nếu trình duyệt đã lưu lựa chọn khác, mở cài đặt để chọn tiếng Việt và bản đồ Việt Nam.

## Máy chủ và giấy phép

Để tạo bản phát hành, chạy `VITE_VIETNAM_EDITION=1 pnpm run build`. Game cần Cloudflare Workers, Durable Objects và WebSocket để đồng bộ phòng. GitHub Pages không chạy được phần máy chủ. Khi tự triển khai, hãy cấu hình tài khoản và tài nguyên Cloudflare của bạn thay cho các định danh của dự án gốc trong [wrangler.jsonc](wrangler.jsonc).

Mã nguồn được phân phối theo [Apache License 2.0](LICENSE). Các thay đổi của bản Việt Nam được ghi trong [ghi chú phiên bản](changelog.d/vi-characters.md). Phần dưới giữ tài liệu kỹ thuật của Polytour gốc.

---

## Polytour · Upstream documentation

A multiplayer property-strategy board game for PC browsers. Two to four players travel from
French cities to Tokyo, buy land, build, pay rent and compete for collections on an
original Three.js toy board. Cloudflare Workers and one SQLite Durable Object per
room own the rules, persistence and WebSockets.

**Status:** first playable prototype. Play opens a private lobby with three server
bots; friends who enter its code take the bots' places, and a player sitting next to
you can join on the same PC. The room's creator leads it: they add or remove bots,
start the match, can lock the room so newcomers wait for approval, hand a bot's place
to someone who arrived mid-game, bring everyone back to the lobby for another game,
and pass the leader role on. A match starts with two to four players. The default preset is
2 M starting cash, 400 k per lap, three festivals, line/triple collection wins and
a two-hour maximum. Room settings can be adjusted before starting.

French and English are available from the welcome header and the in-game view
settings. Language changes update cards, decisions, board labels and tools while
preserving the current room. Three quick sliders sit beside the welcome board;
the lobby's full settings dialog covers every rule and supports precise values. See [LANGUAGES.md](docs/LANGUAGES.md).

In newly created rooms, the first purchase is limited to land and three houses.
Return to your own three-house city after a completed lap to build its hotel.
The direct-hotel custom option is an explicit exception. Existing rooms preserve
their earlier construction rule; create a fresh room to try the new progression.

The current visual target is a viewport-filling isometric board with four compact
player HUDs at its corners, a contextual action area and discreet menus. Play with
a mouse and keyboard. The minimum desktop target is 1280×720; the main review
sizes are 1440×900 and 1920×1080. Journal, dice information, instructions and tile details
open on demand. Mobile is best effort and is not required for this checkpoint.

Each roll uses fresh server `crypto.getRandomValues` on Cloudflare, with uniform
rejection sampling and no external beacon wait. Clients cannot choose the dice;
there are no paid gameplay advantages. New-room settings no longer offer drand.
Saved drand rooms retain their committed-round verification and proof export.

## Play locally

Use the Node version in `.node-version` and the pnpm version in `package.json`:

```sh
pnpm install
pnpm dev
```

Open the displayed local URL, choose a name, and select a game against bots or
create a room for friends in a desktop browser. Friends must use the same reachable
server; separate browser tabs share saved credentials, so use separate browser profiles/private
windows for different seats. Refreshing resumes your seat. A disconnected human
is temporarily controlled by a bot after 60 seconds and regains control on return.

Invitation links open a nickname-only join screen. Enter joins that room; it does
not create a bot game. The room code stays off the invitation screen. Leave returns
to the normal start screen, and a saved seat in the invited room resumes directly.

## Verify

```sh
pnpm typecheck
pnpm lint
pnpm check:version
pnpm test:version
pnpm test
pnpm build
pnpm check:bundle
pnpm check:wrangler
pnpm sim -- --games 1000
pnpm exec playwright install chromium
pnpm test:e2e
pnpm check:drand
pnpm verify:dice path/to/downloaded-proof.json
```

Browser tests use the local Worker and four isolated browser contexts. New-room
dice need no external randomness service. The optional legacy drand integration
requires its public relay to be reachable; `check:drand` waits for a real future
round and writes evidence under the ignored `.local/` directory.
CI runs the deterministic/browser flows with `--grep-invert '@live'`; the tagged
live integration is run explicitly during release verification.
Set `POLYTOUR_BASE_URL` to a branch Preview URL to run
`pnpm test:e2e e2e/room-flow.spec.ts` against the deployed Worker. The UI regression
fixture in `client-flow.spec.ts` requires the local Vite development server.

After a desktop UI change, verify all three desktop sizes, a complete four-seat
match, keyboard focus, contextual decisions, overlay dismissal and reduced
motion. Record actual results in `docs/PLAYABLE_CHECKPOINT.md`; previous browser
results do not establish that the replacement layout passes.

## Prototype boundaries

The supplied first-city and Tokyo building costs and 200 k resort price are
implemented. Intermediate prices, rents, cards and festival behavior are still
prototype rules; exact reference parity and balance need further playtesting.
Accounts, matchmaking, rankings, audio and premium artwork remain planned.
The scene uses original procedural geometry and an accessible light board when
WebGL is unavailable. Earlier mobile-emulation checks are historical evidence,
not a requirement for the desktop redesign. A dedicated touch layout or phone
performance pass can be planned later.

Feature branches have isolated Worker Preview storage. Production deploys from
`main`; see the architecture document before deploying.

## Versions and releases

The application release version comes from `package.json`. It appears in the
welcome footer and the uncached `GET /api/version` response. Every pull request,
including documentation and maintenance, adds a small notes file in
[changelog.d/](changelog.d/README.md) instead of editing the changelog or the
version, so open pull requests never conflict on them. A release
(`pnpm release:prepare`) folds the pending notes into [CHANGELOG.md](CHANGELOG.md)
and bumps the version; see [docs/RELEASING.md](docs/RELEASING.md). Codex and
Claude Code follow the same workflow in [AGENTS.md](AGENTS.md). CI blocks a pull
request or merge-queue entry without a valid fragment.

The version moves only at releases. Include the
Git commit and deployment URL in bug reports to identify the exact build.

Polytour follows the `MAJOR.MINOR.PATCH` conventions of
[Semantic Versioning](https://semver.org/): fixes use patch releases, features use
minor releases, and `1.0.0` marks a deliberate stable launch boundary. See
[RELEASING.md](docs/RELEASING.md) for preparing versions, planning GitHub
milestones, checking compatibility and publishing a verified release.

| Doc | What's in it |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Working rules for AI coding agents (Codex reads it; [CLAUDE.md](CLAUDE.md) imports it for Claude Code) |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Cloudflare system design, Durable Objects, storage, auth |
| [docs/TECH_STACK.md](docs/TECH_STACK.md) | Libraries picked, the reasons, and what we rejected |
| [docs/GAME_DESIGN.md](docs/GAME_DESIGN.md) | New-room rules v0.3, saved-room compatibility, economy, win conditions, engine contract |
| [docs/PROTOCOL.md](docs/PROTOCOL.md) | WebSocket messages and game events |
| [docs/ANIMATION.md](docs/ANIMATION.md) | Art direction, animation pipeline, signature moments, perf budgets |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Phased build plan |
| [docs/RELEASING.md](docs/RELEASING.md), [CHANGELOG.md](CHANGELOG.md) | Application versions, release records and milestone workflow |
| [docs/RANDOMNESS.md](docs/RANDOMNESS.md) | Server CSPRNG, uniform dice, seed rationale and legacy drand compatibility |
| [docs/REFERENCE_PARITY.md](docs/REFERENCE_PARITY.md) | Captured reference values and provisional economy |
| [docs/PLAYABLE_CHECKPOINT.md](docs/PLAYABLE_CHECKPOINT.md) | Verified features, simulator evidence and remaining work |
| [PRODUCT.md](PRODUCT.md), [DESIGN.md](DESIGN.md) | Product and visual direction for the playable client |
