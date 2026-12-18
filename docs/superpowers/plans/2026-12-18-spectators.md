# Khán giả xem trận - kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người mở link xem được ván đang chạy ở chế độ chỉ đọc, chat chung và gửi hiệu ứng cổ vũ.

**Architecture:** Khán giả là một kết nối WebSocket thứ ba bên cạnh ghế và danh sách chờ: `Attachment.seat = null`, `member = null`, thêm trường `spectator`. Họ dùng lại ảnh chụp công khai `toPublic()` và luồng sự kiện hiện có (không có dữ liệu riêng theo ghế nên không cần lọc thêm, chỉ cần kiểm chứng). Chat dùng lại `ChatLine`, hiệu ứng cổ vũ là thông điệp `cheer` mới, không đi qua engine.

**Tech Stack:** TypeScript, Zod, Cloudflare Durable Object (Hibernation), React 19, Motion cho lớp giao diện, Vitest (workerd), Playwright.

**Spec:** `docs/superpowers/specs/2026-12-18-spectators-design.md`

## Điều chỉnh so với spec (đã chọn, cần người duyệt biết)

- Không cấp "mã xem" riêng qua `GET .../watch`. Mã phòng đã là khóa truy cập, một mã xem thêm vào không bảo vệ được gì và cần thêm bảng lưu. Khán giả vào bằng WebSocket subprotocol `spectator`, không cần token.
- Route phía client là `/?watch=<mã>` (cùng kiểu `/?room=<mã>` của lời mời hiện tại), không phải `/xem/...`.
- Việc gộp hiệu ứng cùng loại làm ở client, server chỉ giới hạn tần suất.

## Global Constraints

- Server là nguồn sự thật; khán giả không đi qua `applyAction`, `legalActions`, `intent` hay `lobby` op.
- Tối đa **30** khán giả mỗi phòng; mỗi khán giả tối đa **1 hiệu ứng mỗi 3 giây**; chat dùng `ChatTextSchema` và giới hạn 5 tin mỗi 5 giây như hiện nay, tính riêng từng khán giả.
- Khung WebSocket tối đa 4096 byte và bucket 40 token đã có; khán giả dùng cùng bucket.
- Khán giả không được giữ ván chạy: `seatedSockets()` (`seat !== null`) vẫn quyết định, không được đổi.
- DO: không `setTimeout`/`setInterval`/`accept()`; danh tính khán giả nằm trong `serializeAttachment`; kết nối không bao giờ tạo phòng.
- Phòng đã lưu và phòng cũ tải lại bình thường; tính năng chỉ thêm. Phòng cũ (không có meta `spectators`) mặc định **tắt**, phòng mới mặc định **bật**.
- Không dùng `any`, không `Math.random`/`Date` trong `shared/`. Chỉ dùng dấu `-` ASCII trong UI, mã và chú thích.
- Mọi chuỗi giao diện có ba ngôn ngữ qua `translate as t(fr, en, vi)` (`src/client/i18n.ts`).
- Cần changelog fragment `changelog.d/spectators.md` (ghi cho người chơi, không nhắc phiên bản giao thức); bump `minor`.
- Chỉ commit khi người dùng yêu cầu; tác giả commit là người, kèm `Co-Authored-By`; không sửa `user.name`/`user.email`.

## Review Focus

- Khán giả gửi `intent`, `lobby`, `reaction` hoặc `debug-info`-ngoài-quyền: bị từ chối hoặc bỏ qua, ván không đổi.
- Khán giả thứ 31 mở link: bị từ chối rõ ràng (HTTP 429 `watch-full`), ghế người chơi không bị ảnh hưởng.
- Chủ phòng tắt xem giữa ván: mọi khán giả bị ngắt với thông báo, người chơi không thấy gián đoạn; mở lại thì vào lại được.
- Mọi người chơi thoát hết, còn khán giả: ván vẫn dừng như "không có ai" (khán giả không giữ ván chạy).
- Chat khán giả có seat `null`: client cũ hoặc bong bóng thoại theo ghế không được vỡ.
- Phòng đã lưu từ phiên bản trước, mở bằng link xem: báo "xem trận chưa bật", không lỗi.
- 30 người bấm hiệu ứng cùng lúc: giao diện không giật, không dựng hàng trăm phần tử.

---

### Task 1: Giao thức - kiểu và schema

**Files:**
- Modify: `src/shared/protocol/index.ts`
- Test: `src/shared/protocol/actions.test.ts` (hoặc tệp mới `src/shared/protocol/spectator.test.ts`)

**Interfaces:**
- Produces:
  - `export const CheerSchema = z.enum(["applause","cheer","confetti","spotlight","gasp","boo"])`; `export type Cheer`.
  - `ClientMessage` thêm `{ type: "cheer"; kind: Cheer }`; `ClientMessageSchema` thêm `z.object({ type: z.literal("cheer"), kind: CheerSchema }).strict()`.
  - `ChatLine` đổi thành `{ type:"chat"; id: string; seat: Seat | null; name: string; text: string; mine: boolean; spectator?: true }`.
  - `ServerMessage` thêm `{ type:"cheer"; id: string; kind: Cheer; name: string; mine: boolean }`.
  - `LobbyOp` thêm `{ type: "spectators"; enabled: boolean }` (và vào schema `lobby` op, chỉ chủ phòng dùng, mọi trạng thái).
  - `LobbyState` thêm `spectators?: { enabled: boolean; count: number }`.
  - `welcome.you` thêm `spectator?: { id: string; name: string }`.
  - `export const SPECTATOR_PROTOCOL = "spectator"` và `export const MAX_SPECTATORS = 30`, `export const CHEER_INTERVAL_MS = 3000`.
- Tuân thủ `docs/PROTOCOL.md` về khi nào phải tăng `PROTOCOL_VERSION`; nếu hợp đồng yêu cầu vì client cũ không phân tích được `chat.seat = null` hoặc `cheer`, tăng nó và ghi lý do.

- [ ] **Step 1: Viết test thất bại** - `ClientMessageSchema` chấp nhận `{type:"cheer",kind:"applause"}`, từ chối `{type:"cheer",kind:"bomb"}` và thông điệp có trường thừa; `LobbyOp` `spectators` hợp lệ khi `enabled` là boolean.
- [ ] **Step 2: Chạy** `pnpm vitest run src/shared/protocol` - mong đợi FAIL.
- [ ] **Step 3: Thêm các kiểu và schema như ở Interfaces.** Giữ `strict()` như các thông điệp khác.
- [ ] **Step 4: Chạy lại** - mong đợi PASS; chạy `pnpm typecheck` để thấy mọi chỗ dùng `ChatLine.seat` cần xử lý `null` (sửa ở Task 4).

### Task 2: Worker - nhận khán giả, giới hạn, công tắc, đếm

**Files:**
- Modify: `src/worker/GameRoom.ts`
- Test: `test/worker-spectators.test.ts` (mới; theo mẫu `test/room-diagnostics.test.ts` để dựng phòng và socket)

**Interfaces:**
- Consumes: hằng và schema ở Task 1.
- Produces:
  - `Attachment` thêm `spectator?: { id: string; name: string }`.
  - Meta `spectators: boolean` (ghi `true` trong `init()`; vắng = tắt). Hàm riêng tư `spectatorsEnabled(): boolean`, `spectatorSockets(): WebSocket[]`.
  - `lobby().spectators = { enabled, count: spectatorSockets().length }`.
  - Lobby op `spectators` (chủ phòng, mọi trạng thái, ack như các op khác): ghi meta; khi tắt, đóng mọi socket khán giả bằng `close(1000, "Watching closed")`; sau đó `broadcast({type:"lobby", ...})`.

- [ ] **Step 1: Viết test thất bại**:
  - kết nối WebSocket với subprotocol `["polytour","spectator"]` vào phòng mới nhận `welcome` có `you.seat === null`, `you.spectator.name` dạng "Khán giả N", và `snapshot`/`lobby` giống bản gửi cho một ghế;
  - phòng cũ (xóa meta `spectators`) trả 403 `watch-closed`;
  - khán giả thứ 31 nhận 429 `watch-full`, và một người có token ghế vẫn kết nối được;
  - `lobby.spectators.count` tăng khi vào, giảm khi `webSocketClose`;
  - chủ phòng gửi op `spectators:false` thì mọi khán giả bị đóng;
  - khán giả gửi `intent` hoặc `lobby` nhận `reject` `not-seated` và `seq` không đổi.
- [ ] **Step 2: Chạy** `pnpm vitest run test/worker-spectators.test.ts` - mong đợi FAIL.
- [ ] **Step 3: Sửa `fetch()`** (`GameRoom.ts` quanh dòng 800): nếu `Sec-WebSocket-Protocol` có phần `spectator`, bỏ qua kiểm tra token; kiểm tra bật/tắt (403 `watch-closed`) và số lượng (429 `watch-full`); `acceptWebSocket(pair[1], ["spectator"])`; attachment `seat:null, member:null, spectator:{id: crypto.randomUUID(), name}` với tên "Khán giả N" từ bộ đếm meta `viewerSeq` (tăng bằng một lệnh SQL). Trả cùng `Sec-WebSocket-Protocol: polytour`. Không chạm vào xử lý `timers`/`grace` của ghế.
- [ ] **Step 4: Sửa `welcome()`** để `you` gồm `spectator` khi có; sửa `sync()` để khán giả không phát `presence`, nhưng sau khi vào/ra thì `broadcast` lobby mới (đếm).
- [ ] **Step 5: Xử lý op `spectators` trong `handleLobby`** và đóng socket khi tắt; thêm cập nhật lobby trong `webSocketClose`/`webSocketError` cho khán giả.
- [ ] **Step 6: Chạy lại** test Task này - PASS; chạy toàn bộ `pnpm test` để chắc chắn `seatedSockets()` vẫn không đếm khán giả (thêm một test: chỉ còn khán giả thì ván "không người trông" như cũ).

### Task 3: Worker - chat và hiệu ứng của khán giả

**Files:**
- Modify: `src/worker/GameRoom.ts` (`chatTimes`, nhánh chat/reaction ở `webSocketMessage`)
- Test: `test/worker-spectators.test.ts`

**Interfaces:**
- Consumes: Task 1, 2.
- Produces: `chatTimes: Map<string, number[]>` (khóa `seat:<n>` hoặc `spectator:<id>`); nhánh `cheer`; `ChatLine` cho khán giả có `seat:null, spectator:true, name`.

- [ ] **Step 1: Viết test thất bại**:
  - khán giả gửi `chat` thì mọi socket đã sync (ghế, chờ, khán giả) nhận `chat` có `spectator:true`, `seat:null`, `mine` đúng theo người nhận;
  - khán giả gửi `cheer` thì tất cả nhận `cheer`; gửi lại trong 3 giây bị bỏ qua (không có thông điệp thứ hai), sau 3 giây qua được;
  - khán giả gửi `reaction` bị bỏ qua, người chơi gửi `cheer` bị bỏ qua;
  - khán giả gửi 6 chat trong 5 giây nhận `chat-limited` ở tin thứ 6;
  - bài kiểm tra riêng tư: gói `welcome` (JSON) của khán giả có `snapshot` bằng đúng `toPublic` của ván và không chứa chuỗi `token`, `token_hash` hay `seed`.
- [ ] **Step 2: Chạy** - FAIL.
- [ ] **Step 3: Cho phép khán giả đi qua nhánh chat** (không còn `seat === null` thì thoát sớm cho khán giả); khóa giới hạn theo chuỗi; người nhận là mọi socket đã `synced` (không chỉ `seat !== null`).
- [ ] **Step 4: Thêm nhánh `cheer`**: chỉ khi `attachment.spectator`, kiểm tra `CHEER_INTERVAL_MS` bằng bản ghi thời gian trong bộ nhớ (Map `cheerAt`), phát `{type:"cheer", id, kind, name, mine}` cho mọi socket đã sync. Bỏ qua im lặng khi vi phạm.
- [ ] **Step 5: Từ chối khán giả** ở `reaction`; đảm bảo `intent`, `lobby` giữ nguyên kết quả `not-seated`.
- [ ] **Step 6: Chạy** - PASS.

### Task 4: Client - kết nối, phân tích thông điệp, trạng thái

**Files:**
- Modify: `src/client/net/server-message.ts`, `src/client/net/room.ts`
- Test: `src/client/net/server-message.test.ts`, `src/client/net/room-response.test.ts` nếu cần

**Interfaces:**
- Consumes: Task 1.
- Produces: `SPECTATOR_CREDENTIALS(roomCode: string): RoomCredentials` (token là chuỗi rỗng, `seat: null`); `useRoom` trả thêm `spectator: { id: string; name: string } | null`, `cheers: CheerEvent[]` (với `CheerEvent = { id: string; kind: Cheer; name: string; mine: boolean; received: number }`), `cheer(kind: Cheer): void`, và `chat(text)` hoạt động cho khán giả.

- [ ] **Step 1: Viết test thất bại** cho bộ phân tích: chấp nhận `chat` có `seat:null, spectator:true`, `cheer`, `lobby.spectators`, `welcome.you.spectator`; vẫn từ chối kiểu lạ.
- [ ] **Step 2: Chạy** `pnpm vitest run src/client/net` - FAIL.
- [ ] **Step 3: Cập nhật bộ phân tích Zod** trong `server-message.ts` theo Task 1.
- [ ] **Step 4: Sửa `useRoom`**: khi `credentials.token === ""` dùng subprotocol `["polytour","spectator"]` thay vì `seat.<token>`; không lưu thông tin xác thực này vào `localStorage`; không gọi `leave` API; thêm `case "cheer"` (giữ tối đa 40 mục cuối) và `spectator` từ `welcome`; `act`/`send` cho khán giả chỉ cho `chat` và `cheer`.
- [ ] **Step 5: Chạy** test Task này và `pnpm typecheck`; sửa mọi chỗ dùng `ChatLine.seat` (ví dụ bong bóng thoại trong `PlayerSpeech`) để bỏ qua dòng có `seat === null`.

### Task 5: Client - vào xem, màn hình chỉ đọc, công tắc chủ phòng

**Files:**
- Modify: `src/client/App.tsx` (đọc `?watch=`, dựng màn hình chỉ đọc, nút "Link xem" cạnh lời mời quanh dòng 2359), `src/client/ui/RoomChat.tsx` (nhãn "Khán giả", công tắc ẩn chat khán giả), `src/client/ui/RoomPeople.tsx` hoặc `PauseMenu.tsx` (công tắc "Cho xem trận" và số khán giả; chọn chỗ đang chứa các thiết lập chủ phòng)
- Create: `src/client/ui/WatchBanner.tsx` (+ `.css`)
- Test: `e2e/spectator-flow.spec.ts` (Task 7), `src/client/ui/*.test.ts` nếu logic thuần tách được

**Interfaces:**
- Consumes: Task 4.
- Produces: `WatchBanner({ roomCode, count, name }: {...})` - dải trên cùng "Bạn đang xem trận" với số khán giả.

- [ ] **Step 1: Đọc `App.tsx` quanh dòng 2190-2360** (lời mời, thông tin xác thực đã lưu, `?room=`) và `InvitationEntry.tsx`; thêm nhánh `?watch=<mã>` tạo `SPECTATOR_CREDENTIALS` mà không đụng thông tin ghế đã lưu.
- [ ] **Step 2: Màn hình khán giả**: dùng cùng bàn cờ nhưng ẩn mọi nút hành động, `DecisionPanel` và `ReactionPicker`; hiện `WatchBanner`; khi lobby `status:"lobby"` hiện phòng chờ chỉ đọc; khi `finished` hiện kết quả như người chơi; khi `watch-closed`/`watch-full`/ngắt do tắt xem, hiện thông báo ba ngôn ngữ và nút quay về trang chính.
- [ ] **Step 3: Chủ phòng**: nút "Link xem" sao chép `${origin}/?watch=${roomCode}`; công tắc "Cho xem trận" gửi op `spectators`; hiện `lobby.spectators.count`.
- [ ] **Step 4: Chat**: dòng khán giả có nhãn "Khán giả"; công tắc cá nhân ẩn chat khán giả (trạng thái cục bộ, không gửi server). Khung chat khán giả không có mục `reaction`.
- [ ] **Step 5: Chạy** `pnpm typecheck && pnpm lint`; mở bằng trình duyệt thật tại 1280x720, 1440x900, 1920x1080 và kiểm tra tiêu điểm bàn phím.

### Task 6: Client - hiệu ứng cổ vũ

**Files:**
- Create: `src/client/ui/SpectatorBar.tsx`, `src/client/ui/CheerBurst.tsx`, `src/client/ui/cheers.ts` (+ `.css`)
- Modify: `src/client/sound.ts` (tiếng vỗ tay, reo, "ồ", la ó, theo công tắc âm thanh có sẵn), `src/client/App.tsx` (gắn hai thành phần)
- Test: `src/client/ui/cheers.test.ts`

**Interfaces:**
- Produces: `coalesceCheers(events: CheerEvent[], windowMs: number): { kind: Cheer; count: number; names: string[] }[]` (thuần, gộp cùng `kind` trong cửa sổ, dựa trên `received`); `SpectatorBar({ onCheer, disabledUntil })` với 6 nút và đếm ngược 3 giây; `CheerBurst({ cheers, reducedMotion })` vẽ lớp phủ DOM bằng Motion.

- [ ] **Step 1: Viết test thất bại** cho `coalesceCheers`: 30 sự kiện `applause` trong 500 ms ra một mục `count: 30`; hai `kind` khác nhau ra hai mục; sự kiện cách xa hơn cửa sổ ra hai mục.
- [ ] **Step 2: Chạy** `pnpm vitest run src/client/ui/cheers.test.ts` - FAIL.
- [ ] **Step 3: Cài `coalesceCheers`** (hàm thuần, không dùng `Date`; nhận thời gian từ `received`).
- [ ] **Step 4: Dựng `CheerBurst`** với giới hạn cứng số phần tử hiện cùng lúc (tối đa 24; phần dư gộp thành cường độ lớn hơn): vỗ tay và cổ vũ là bong bóng cùng tiếng, pháo giấy rơi, đèn sân khấu quét nhẹ, "ồ" và la ó là bong bóng chữ. Khi `prefers-reduced-motion`: bỏ quét đèn, rung và rơi, chỉ hiện biểu tượng và chữ tĩnh. Lớp phủ nằm trên bàn, `pointer-events: none`, không che `DecisionPanel`.
- [ ] **Step 5: Dựng `SpectatorBar`** ở góc dưới (khán giả) và chấm nhỏ hiện số khán giả đang xem cho người chơi; nút bị khóa 3 giây sau mỗi lần bấm, khớp giới hạn server.
- [ ] **Step 6: Chạy** `pnpm lint && pnpm typecheck`; kiểm tra bằng trình duyệt thật: bấm liên tục từ hai tab, không giật, hiệu ứng không che nút quyết định ở ba cỡ màn hình.

### Task 7: Tài liệu, ghi chú phát hành, e2e, kiểm tra cuối

**Files:**
- Modify: `docs/PROTOCOL.md`, `docs/ARCHITECTURE.md` (mục "Deploys and games in progress": phòng cũ tắt xem), `AGENTS.md` (trạng thái nếu cần)
- Create: `changelog.d/spectators.md`, `e2e/spectator-flow.spec.ts`

- [ ] **Step 1: Viết e2e thất bại**: tạo phòng bằng một người chơi và bot, mở thêm một ngữ cảnh trình duyệt tới `/?watch=<mã>`, kiểm tra thấy bàn cờ và dải "đang xem", gửi một chat và thấy nó có nhãn "Khán giả" ở phía người chơi, bấm một hiệu ứng và thấy nó hiện; tắt xem ở phía chủ phòng thì khán giả thấy thông báo.
- [ ] **Step 2: Chạy** `pnpm test:e2e -g spectator` - FAIL cho đến khi Task 5 và 6 xong, rồi PASS.
- [ ] **Step 3: Viết tài liệu** giao thức mới (subprotocol `spectator`, `cheer`, `chat.spectator`, op `spectators`, mã đóng `Watching closed`) và ghi chú tương thích phòng cũ.
- [ ] **Step 4: Viết `changelog.d/spectators.md`** bắt đầu bằng `<!-- bump: minor -->`, mục `### Added` bằng lời cho người chơi (xem trận qua link, chat chung, hiệu ứng cổ vũ, chủ phòng bật hoặc tắt). Nêu rõ phòng đang chơi từ trước mặc định tắt xem.
- [ ] **Step 5: Kiểm tra toàn bộ**: `pnpm check:fragments`, `pnpm test:version`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build && pnpm check:bundle`, `pnpm test:e2e`. Tất cả phải qua; báo cáo trung thực nếu có lỗi.
