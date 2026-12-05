# PHƯƠNG ÁN ĐÓNG GÓI WINDOWS + NỀN ĐỒNG BỘ — App Tính lương & Chấm công
**Thi công trình Kiến trúc sư duyệt · 28/11/2026 · Theo Thay đổi kiến trúc số 1 trong SPEC-GD1 (Mục 1 và Lát 1 đã sửa).**
*Luật nghiệp vụ không đổi. Tài liệu này chỉ trình cách đóng gói + cơ chế đồng bộ để duyệt TRƯỚC khi làm.*

## 1. Đóng gói app máy tính Windows — đề xuất: Electron
- **Chọn: Electron + electron-builder (bộ cài NSIS).** App mở bằng biểu tượng trên desktop,
  cửa sổ riêng, không gõ lệnh, không cần mạng. Next.js chạy ở chế độ standalone server cục bộ
  trong tiến trình nền do Electron quản (cổng localhost ngẫu nhiên; ghi chú làm rõ đã được
  Kiến trúc sư chấp nhận 28/11/2026: tiến trình nền chạy bằng node.exe đóng gói kèm bộ cài,
  Electron chỉ làm vỏ — xem ghi chú dưới QĐ-06 trong DECISIONS.md), cửa sổ Electron nạp giao diện từ đó —
  toàn bộ code giao diện/service hiện có dùng lại, chỉ thay tầng dữ liệu (mục 2).
- Vì sao không Tauri: Tauri nhẹ hơn nhưng cần toolchain Rust và vẫn phải build trên máy Windows;
  Electron nặng hơn (~150 MB bộ cài) nhưng hệ sinh thái đóng gói chín chắn, ít rủi ro cho quy mô này.
  Vì sao không "Node đóng gói + mở trình duyệt": không có cửa sổ riêng đúng nghĩa, dễ bị tắt nhầm tiến trình nền.
- **Nơi build bộ cài:** build trên máy Windows thật (máy anh Đạt hoặc máy kế toán) bằng 1 lệnh
  `npm run dist:win` — môi trường Linux của Thi công không đóng gói được bộ cài Windows có chữ ký/ngữ cảnh đúng.
  Thi công chuẩn bị script + hướng dẫn; bước build cuối làm cùng QC trên máy Windows.
- Dữ liệu đặt ở thư mục cố định: `%APPDATA%\TinhLuongChamCong\data.db` (đúng 1 file SQLite).
  Cấu hình máy (vai trò máy, địa chỉ server, mốc đồng bộ) nằm ở file riêng `app-config.json`
  CẠNH file dữ liệu — cố ý KHÔNG nằm trong file dữ liệu, vì mốc đồng bộ và vai trò máy là của
  từng máy, không được đi theo file khi đồng bộ sang máy khác.

## 2. Tầng dữ liệu: PostgreSQL → SQLite 1 file (Drizzle giữ nguyên — QĐ-01)
- Đổi dialect Drizzle từ pg sang sqlite (better-sqlite3). Schema port tương ứng:
  uuid → text (app tự sinh), enum → text + check, timestamp → text ISO, jsonb → text JSON,
  bigint tiền → integer. Migration viết lại từ đầu cho SQLite (dữ liệu hiện tại chỉ là dữ liệu mẫu chạy thử, không có dữ liệu thật phải di trú).
- Toàn bộ service/nghiệp vụ giữ nguyên (API Drizzle gần như không đổi); test chuyển sang SQLite in-memory.
  Bỏ PGlite/postgres.js khỏi cây phụ thuộc.

## 3. Vai trò máy (khóa sửa ở tầng xử lý)
- Lần chạy đầu: app yêu cầu chọn vai trò máy — Máy sửa hoặc Máy xem (mặc định gợi ý theo máy cài).
- Mọi thao tác ghi (tạo/sửa/xóa/chốt/đổi tham số…) đều đi qua 1 cổng kiểm tra ở tầng service:
  máy có vai trò «xem» → từ chối với mã MACHINE_VIEW_ONLY, kể cả khi tài khoản là Quản trị.
  Giao diện đồng thời ẩn/khóa nút sửa (chỉ là lớp trình bày; cổng thật ở tầng xử lý).
- Đổi vai trò máy: chỉ tài khoản Quản trị, trong màn Cài đặt, bắt buộc xác nhận, ghi nhật ký
  (nhật ký nằm trong file dữ liệu — lần đổi vai trò được ghi khi máy đang ở trạng thái trước khi đổi).

## 4. Nền đồng bộ (theo Mục 1 của SPEC)
- Đích giữ file (ĐIỂM B ĐÃ CHỐT 28/11/2026 theo quyết định của anh Đạt): kho lưu trữ đám mây
  tương thích chuẩn S3 — Cloudflare R2 là đích tham chiếu. File đồng bộ là ĐÚNG 1 object trong
  bucket (GET/PUT object, ký AWS Signature V4). Cài đặt dạng S3: địa chỉ endpoint · tên bucket ·
  tên object (khai trong Cài đặt, mặc định gợi ý `du-lieu-luong.enc`) · Access Key ID + Secret
  Access Key · khóa mã hóa (mục riêng, xem dưới) · nút «Kiểm tra kết nối». Secret của S3 chỉ là
  khóa truy cập kho, KHÔNG dùng làm khóa mã hóa. Việc tạo tài khoản R2 + bucket + cấp khóa thuộc
  bước triển khai trên máy thật; khóa chỉ nhập qua màn Cài đặt trên từng máy, không vào code.
- Mã hóa: trước khi rời máy, file được mã hóa AES-256-GCM bằng **khóa mã hóa là một mục RIÊNG
  trong Cài đặt** (sửa đổi bắt buộc theo phán quyết Kiến trúc sư 28/11/2026 — KHÔNG suy ra từ mã
  truy cập). Mã truy cập chỉ để xác thực với server giữ file; khóa mã hóa là bí mật riêng của hai
  máy dùng chung — lộ mã truy cập thì file trên server vẫn không đọc được. Khóa AES suy từ khóa mã
  hóa bằng scrypt + salt ngẫu nhiên nằm trong phong bì file; file trên server là bản mã hóa,
  server không đọc được nội dung. (Code đã thi công đúng dạng này: trường syncEncryptionKey riêng
  trong app-config.json.)
- Mốc đồng bộ: app lưu trong app-config.json — hàm băm (SHA-256) của bản máy và bản server tại lần
  đồng bộ thành công gần nhất + thời gian. Bấm Đồng bộ:
  - server không đổi, máy đổi → đẩy bản máy lên (máy sửa).
  - máy không đổi, server đổi → tải về thay bản máy (máy xem chủ yếu đi đường này).
  - cả hai cùng đổi → XUNG ĐỘT: cảnh báo, không tự ghi đè; người dùng chọn giữ bản nào;
    bản bị thay được lưu dự phòng `data-YYYYMMDD-HHmm.db` trong thư mục app trước khi thay.
  - máy xem bấm Đồng bộ: chỉ kéo về; nếu bản máy của máy xem khác bản server (dù không sửa được
    qua app, file có thể bị thay ngoài app) → cảnh báo như xung đột, không tự ghi đè.
- Nút Đồng bộ đặt ở thanh tiêu đề, luôn thấy, kèm dòng trạng thái lần đồng bộ gần nhất.

## 5. Sao lưu/khôi phục trong mô hình mới
- Sao lưu = chép file data.db ra nơi an toàn (nút trong Cài đặt: «Sao lưu file dữ liệu» chọn nơi lưu).
- Khôi phục = chọn file .db đã sao lưu để thay file hiện tại (chỉ Quản trị, có xác nhận, file hiện
  tại tự lưu dự phòng trước khi thay, ghi nhật ký sau khi khôi phục xong).

## 6. Thứ tự thi công đề xuất (sau khi được duyệt)
1. Port tầng dữ liệu sang SQLite + test hồi quy toàn bộ (nghiệp vụ không đổi, test cũ chuyển theo).
2. Cổng vai trò máy ở tầng service + màn Cài đặt (vai trò máy, server, mã truy cập) + test chặn sửa trên máy xem (gọi thẳng API cũng bị chặn).
3. Nền đồng bộ (kéo/đẩy/xung đột/mã hóa) + test bằng server file cục bộ giả lập.
4. Đóng gói Electron + build thử trên máy Windows cùng QC.

## Điểm chờ duyệt/chốt
- A. Duyệt Electron làm vỏ đóng gói (hay chọn Tauri)?
- B. Server đích cho file đồng bộ là gì, ai cấp mã truy cập?
- C. Tên thư mục dữ liệu `%APPDATA%\TinhLuongChamCong\` đạt chưa?
