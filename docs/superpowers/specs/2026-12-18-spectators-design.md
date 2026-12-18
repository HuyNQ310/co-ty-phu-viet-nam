# Khán giả xem trận qua link - thiết kế

Trạng thái: chờ duyệt. Đợt 3 trong kế hoạch nhiều đợt, làm trước theo yêu cầu.

## Mục đích

Hôm nay, người mở link mời chỉ vào được phòng chờ hoặc nhận ghế, hết ghế thì
báo `room-full`. Người chơi muốn gửi link cho bạn bè để họ **xem ván đang chạy**,
**chat chung** với người chơi và **cổ vũ** như khán giả ngoài sân.

## Mục tiêu

- Link `/xem/<mã phòng>` mở ván đang chạy ở chế độ chỉ xem, không cần ghế.
- Khán giả thấy bàn cờ, tiền, nhà, lượt đi và sự kiện như người chơi thấy, theo
  thời gian thực và tự nối lại khi mất mạng.
- Khán giả chat trong khung chat chung hiện có. Dòng của họ có nhãn "Khán giả".
- Khán giả gửi hiệu ứng cổ vũ hiện trên bàn cờ cho mọi người thấy.
- Chủ phòng bật hoặc tắt việc cho xem, và sao chép link xem.

## Không làm

- Khán giả không đổi được trạng thái ván, không ném đồ trúng người chơi, không
  tác động tới tiền, xúc xắc hay lượt.
- Không nhìn thấy thông tin riêng: bài Cơ hội đang giữ, bộ bài còn lại, hạt
  giống ngẫu nhiên, thẻ bài người chơi chưa công khai.
- Không chat riêng, không xem lại ván đã kết thúc, không phát sóng ra ngoài.

## Điều tuyệt đối tránh

- Rò thông tin riêng qua ảnh chụp hoặc sự kiện cho khán giả.
- Khán giả làm ván chạy tiếp khi mọi người chơi đã thoát
  (xem `GameRoom.ts`, ghi chú "unattended match").
- Khán giả làm đầy hoặc chặn ghế của người chơi.
- Cho phép phá phòng bằng chat hoặc hiệu ứng liên tục.

## Ràng buộc

- Server là nguồn sự thật. Engine không đổi, khán giả không đi qua `applyAction`.
- Mọi thông điệp mới qua Zod trong `shared/protocol`. Không dùng `any`.
- DO dùng WebSocket Hibernation: danh tính khán giả nằm trong
  `serializeAttachment`, không dùng `setTimeout`. Tạo hoặc kết nối không bao giờ
  tạo phòng mới.
- Phòng đã lưu và ván đang chạy phải tải được sau khi triển khai. Tính năng chỉ
  thêm, không đổi luật. Ghi trong `docs/ARCHITECTURE.md` và `docs/PROTOCOL.md`.
- Hiệu ứng trên bàn đi qua Director. Cảnh 3D dùng GSAP, phần giao diện dùng
  Motion, tôn trọng `prefers-reduced-motion`.
- Mọi ván cần changelog fragment (`changelog.d/`), ghi bằng lời cho người chơi.

## Các cách đã cân nhắc

- **A. Vai trò khán giả riêng (đã chọn).** Kết nối chỉ đọc không cần ghế, nhận
  ảnh chụp và sự kiện đã lược thông tin riêng. Gọn, không đụng luật, tách rõ khỏi
  ghế.
- **B. Dùng lại danh sách chờ.** Ít code hơn nhưng danh sách chờ có duyệt, khóa
  phòng và nhường ghế cho bot, nên dễ lẫn với khán giả.

## Hành vi

### Vào xem
- Chủ phòng bật "Cho xem trận" (mặc định bật cho phòng mới, tắt cho phòng cũ).
  Khi tắt, mọi khán giả đang xem bị ngắt kèm thông báo.
- `GET /api/rooms/<mã>/watch` cấp một mã xem ngẫu nhiên, hợp lệ cho một kết nối
  chỉ đọc. Mã này khác mã ghế và không dùng để vào ghế. Giới hạn **30 khán giả**
  mỗi phòng, vượt thì báo phòng xem đã đầy.
- Ván chưa bắt đầu: khán giả thấy phòng chờ chỉ đọc. Ván đã kết thúc: thấy kết quả.

### Dữ liệu cho khán giả
- Ảnh chụp và sự kiện lấy từ cùng nguồn công khai như người chơi, đã loại các
  trường riêng (bài đang giữ, hạt giống, bộ bài, bằng chứng chưa công khai).
- Có một bài kiểm tra tự động: so sánh gói gửi cho khán giả với danh sách trường
  được phép, chạy trên nhiều trạng thái ván.

### Chat chung
- Dùng lại `ChatLine` với thêm cờ khán giả và tên hiển thị (tên tự đặt, cắt ngắn,
  mặc định "Khán giả 1, 2..."). Dùng cùng bộ lọc `ChatTextSchema` và giới hạn
  tốc độ hiện có, tính riêng cho từng khán giả.
- Khung chat có nhãn "Khán giả" cho các dòng này. Người chơi có thể ẩn chat khán
  giả bằng một công tắc cá nhân (chỉ phía họ).

### Hiệu ứng khán giả
- Thêm thông điệp `cheer` với `kind`: vỗ tay, cổ vũ, pháo giấy, bật đèn sân khấu,
  "ồ" và la ó nhẹ. Không có đích là ghế nào, không đổi tiền, không đổi trạng thái.
- Giới hạn: mỗi khán giả tối đa một hiệu ứng mỗi 3 giây. Cả phòng gộp hiệu ứng
  cùng loại trong cửa sổ ngắn rồi phát một lần, để 30 người bấm cùng lúc không
  làm giật.
- Hiện trên bàn: vỗ tay và cổ vũ là bong bóng và tiếng ồn nền, pháo giấy rơi
  trên bàn, đèn sân khấu quét nhẹ. Có biểu tượng nhỏ cạnh số khán giả cho biết
  vừa có hiệu ứng. Âm thanh theo công tắc âm thanh hiện có.
- Chế độ giảm chuyển động: không rung, không quét đèn, chỉ biểu tượng và chữ.

### Giao diện
- Khán giả: màn hình bàn cờ như người chơi, bỏ nút hành động. Có dải trên cùng
  "Bạn đang xem trận", số khán giả và thanh hiệu ứng ở góc dưới.
- Chủ phòng: nút "Link xem" cạnh "Sao chép lời mời", hiện số khán giả đang xem.
- Kiểm tra bố cục ở 1280x720, 1440x900 và 1920x1080, theo quy tắc của dự án.

## Cái để người xây quyết định

- Tên route phía client (`/xem/...`) và việc gắn với SEO/`NotFound`.
- Cách xóa khán giả ngắt kết nối lâu, miễn là không dùng `setTimeout` trong DO.
- Cách trình bày số khán giả trên người chơi.
- Âm thanh và hình ảnh cụ thể của từng hiệu ứng, miễn đúng quy tắc trên.

## Kiểm thử và hoàn thành

- Kiểm tra loại bỏ thông tin riêng cho khán giả (bắt buộc).
- Thử nghiệm DO: vào xem, chat, hiệu ứng, ngắt kết nối và nối lại, giới hạn
  30 khán giả, tắt xem giữa ván, khán giả không làm ván chạy khi vắng người chơi.
- e2e: một người chơi và một khán giả xem cùng ván.
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, và kiểm tra giao diện bằng trình
  duyệt thật.
