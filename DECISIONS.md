# DECISIONS.md — App Tính lương & Chấm công
(Mẫu theo Chuẩn DNME v1.3, H-02. Quyết định đã ghi chỉ đổi bằng mục mới
ghi rõ "Thay thế QĐ-[số]"; không sửa lặng lẽ mục cũ.)

## QĐ-01 — ORM là Drizzle (đề xuất của Thi công, chờ Kiến trúc sư duyệt cùng AGENTS.md)
- **Ngày:** 28/11/2026
- **Quyết định:** Dùng Drizzle ORM + drizzle-kit cho PostgreSQL; validate bằng Zod dùng chung client/server.
- **Lý do:** Chuẩn v1.3 cho phép Prisma hoặc Drizzle. Drizzle nhẹ, schema là TypeScript thuần,
  migration sinh tự động, ít lớp trừu tượng — hợp quy mô dưới 10 người và giảm API bịa khi AI code.
  Phương án loại: Prisma (nặng hơn, thêm engine nhị phân; vẫn đạt chuẩn nếu Kiến trúc sư chọn lại).
- **Ràng buộc hệ quả:** Mọi truy vấn đi qua Drizzle, cấm SQL thô nối chuỗi. Đổi ORM chỉ qua
  quyết định mới thay thế QĐ này trước khi có migration đầu tiên trên dữ liệu thật.

## QĐ-02 — Quản lý gói bằng npm và khóa phiên bản Next.js đã vá
- **Ngày:** 28/11/2026
- **Quyết định:** Dùng npm (package-lock.json là khóa), Next.js cố định 15.5.29, React 19.1.0.
- **Lý do:** create-next-app mặc định cài Next 15.5.6 có cảnh báo bảo mật CVE-2025-66478;
  15.5.29 là bản vá backport cùng dòng 15.5, không đổi kiến trúc.
- **Ràng buộc hệ quả:** Nâng major Next.js phải có brief riêng và chạy lại toàn bộ kiểm chứng.

## Ghi chú duyệt QĐ-01 — 28/11/2026
- **Trạng thái:** ĐÃ ĐƯỢC KIẾN TRÚC SƯ DUYỆT ngày 28/11/2026 (phán quyết bước (a) Lát 1).
- **Nội dung:** QĐ-01 (Drizzle ORM) có hiệu lực thi công từ bước (b) Lát 1. Mục QĐ-01 gốc giữ nguyên không sửa.
- **Kèm theo:** QĐ-02 được ghi nhận; AGENTS.md được duyệt nguyên văn; package cài theo nhu cầu
  trong danh sách khóa của AGENTS.md không cần hỏi lại từng lần.

## QĐ-03 — Driver DB và PostgreSQL nhúng cho môi trường không có server PostgreSQL
- **Ngày:** 28/11/2026 · **Người quyết:** Thi công (chi tiết kỹ thuật trong phạm vi Chuẩn, báo Kiến trúc sư ở báo cáo đóng Lát 1)
- **Quyết định:** Truy cập PostgreSQL qua driver postgres.js (DATABASE_URL). Khi không có DATABASE_URL,
  app tự chạy PostgreSQL nhúng PGlite (cùng dialect PostgreSQL, cùng bộ migration Drizzle) lưu ở .data/pglite.
- **Lý do:** Máy thi công không có PostgreSQL server/docker; SPEC/Chuẩn khóa PostgreSQL + Drizzle chứ không
  khóa cách cấp DB ở môi trường chạy thử. Có DATABASE_URL thật thì app dùng PostgreSQL thật, không đổi code.
- **Ràng buộc hệ quả:** Schema chỉ dùng tính năng PostgreSQL chuẩn mà cả hai đích đều hỗ trợ; trước khi
  dùng production phải chạy kiểm chứng trên DATABASE_URL thật.

## QĐ-04 — Thay thế QĐ-03: Đổi kiến trúc sang app máy tính + 1 file SQLite + đồng bộ file + vai trò máy
- **Ngày:** 28/11/2026 · **Nguồn:** Thay đổi kiến trúc số 1 của anh Đạt, Kiến trúc sư ghi vào SPEC-GD1
  Mục 1–2 + Phiếu N-01 (sửa đổi) + bổ sung hai vai trò máy; số hiệu và quan hệ thay thế do Kiến trúc sư
  phán quyết ngày 28/11/2026 trong phán quyết về báo cáo đóng Lát 1 (QĐ-03 giữ nguyên văn làm lịch sử).
- **Quyết định:** App là APP MÁY TÍNH (Windows) local-first; toàn bộ dữ liệu nằm trong ĐÚNG 1 file
  SQLite duy nhất tại thư mục dữ liệu cố định của app (Drizzle giữ nguyên theo QĐ-01, đổi dialect
  sang SQLite/better-sqlite3; bỏ hẳn PostgreSQL/PGlite, không giữ hai đích). Server chỉ giữ đúng 1
  file dữ liệu ĐÃ MÃ HÓA; có nút Đồng bộ (kéo về / đẩy lên theo mốc đồng bộ, xung đột không tự ghi
  đè). Hai vai trò máy Máy sửa / Máy xem độc lập với vai trò tài khoản; Máy xem bị khóa mọi thao tác
  ghi ở tầng service. Cấu hình máy lưu ở file cấu hình RIÊNG ngoài file dữ liệu.
- **Trạng thái:** ĐÃ THI CÔNG trong Lát 1 sửa đổi (b')–(g'); đóng gói Windows (h') theo QĐ-05.
- **Ghi chú số hiệu:** Mục này khởi đầu là mục «chờ brief sửa đổi» ghi ngày 28/11/2026 khi có chỉ thị
  dừng; nội dung quyết định đầy đủ được ghi lại tại đây theo phán quyết số hiệu của Kiến trúc sư.
- **Mục bổ sung (28/11/2026, theo tin làm rõ trạng thái của Kiến trúc sư — ghi bổ sung, không sửa
  nội dung cũ):** Tài liệu phương án đóng gói/đồng bộ (docs/PHUONG-AN-DONG-GOI-VA-DONG-BO.md) từng
  ở trạng thái «đóng băng» theo chỉ thị dừng kiến trúc cũ — trạng thái đó ĐÃ HẾT: tài liệu đã được
  Kiến trúc sư DUYỆT ngày 28/11/2026 theo phán quyết duyệt phương án đóng gói + đồng bộ, kèm 1 sửa
  đổi bắt buộc (khóa mã hóa là mục riêng trong Cài đặt, không suy từ mã truy cập — Mục 4 của tài
  liệu đã sửa cho khớp). Chỉ thị dừng kiến trúc cũ đã được các văn bản sau hấp thụ; phần PostgreSQL
  dừng hẳn, không có gì phải dừng thêm. QĐ-04 giữ vai trò quyết định Thay đổi kiến trúc số 1 như đã
  ghi (Kiến trúc sư chấp nhận cách đánh số này); Electron là QĐ-05.
  **Đính chính số hiệu (theo tin ghi nhận bản cuối của Kiến trúc sư, 28/11/2026):** câu «Electron
  là QĐ-05» ở trên đã được thay bằng chốt số hiệu bản cuối — QĐ-05 là quyết định SQLite 1 file
  (tách lại thành mục riêng dưới đây), Electron ghi thành QĐ-06. Dòng trạng thái của QĐ-04 nhắc
  «đóng gói theo QĐ-05» cũng đọc theo đính chính này: đóng gói theo QĐ-06.

## QĐ-05 — Tầng dữ liệu: 1 file SQLite duy nhất (thay thế QĐ-03)
- **Ngày:** 28/11/2026 · **Nguồn:** Thay đổi kiến trúc số 1 trong SPEC-GD1 + Phiếu N-01 (sửa đổi);
  số hiệu do Kiến trúc sư chốt bản cuối tại tin ghi nhận 28/11/2026 (chấp nhận cách ghi gốc của
  Thi công; mục này từng bị gộp tạm dưới QĐ-04 trong lúc chờ chốt số, nay tách lại nguyên trạng).
- **Quyết định:** Toàn bộ dữ liệu app nằm trong ĐÚNG 1 file SQLite tại thư mục dữ liệu cố định
  của app. Drizzle ORM giữ nguyên (QĐ-01), đổi dialect từ PostgreSQL sang SQLite (better-sqlite3).
  Bỏ PostgreSQL/PGlite/postgres.js khỏi cây phụ thuộc. Cấu hình máy (vai trò máy, địa chỉ server,
  mã truy cập, khóa mã hóa, mốc đồng bộ) lưu ở file cấu hình RIÊNG ngoài file dữ liệu.
- **Hệ quả:** Migration viết lại cho SQLite; mọi luật nghiệp vụ đã khóa giữ nguyên; QĐ-03 hết
  hiệu lực thi công kể từ quyết định này.

## QĐ-06 — Đóng gói Windows: Electron + electron-builder (bộ cài NSIS); thư mục dữ liệu %APPDATA%\TinhLuongChamCong\
- **Ngày:** 28/11/2026 · **Nguồn:** Phán quyết Kiến trúc sư về phương án đóng gói + đồng bộ
  (đọc bản đầy đủ docs/PHUONG-AN-DONG-GOI-VA-DONG-BO.md và AGENTS.md đã cập nhật — cả hai được
  DUYỆT nguyên trạng, kèm 1 sửa đổi bắt buộc ở Mục 4 của phương án về khóa mã hóa riêng).
  **Số hiệu:** ghi là QĐ-06 theo tin ghi nhận bản cuối của Kiến trúc sư ngày 28/11/2026 — dòng
  này thay chỉ thị «QĐ-05 cho Electron» trong phán quyết duyệt trước đó (QĐ-05 là SQLite 1 file).
- **Quyết định:** Đóng gói bằng Electron + electron-builder, bộ cài NSIS; Next.js standalone chạy
  server cục bộ trong tiến trình Electron. Thư mục dữ liệu cố định của app trên Windows:
  %APPDATA%\TinhLuongChamCong\ (file data.db + app-config.json + thư mục backups ở đó).
- **Thứ tự:** bước 1 (port SQLite + hồi quy), 2 (vai trò máy + Cài đặt), 3 (đồng bộ + server giả
  lập cục bộ) làm ngay; bước 4 (build bộ cài trên máy Windows thật cùng QC) làm ở cuối phần bổ
  sung, Kiến trúc sư điều phối máy và thời điểm.
- **Chưa chốt (không chặn bước 1–3):** server đích cho file đồng bộ — quyết định triển khai của
  anh Đạt; Cài đặt giữ dạng chung (địa chỉ + mã truy cập + khóa mã hóa riêng + nút kiểm tra kết
  nối), không khóa cứng nhà cung cấp nào vào code.

- **Ghi chú làm rõ (Kiến trúc sư CHẤP NHẬN 28/11/2026, khi đối chiếu phần chuẩn bị triển
  khai):** trong bản đóng gói, server standalone chạy bằng **node.exe (bản Windows) đóng gói
  kèm bộ cài**, Electron chỉ làm vỏ cửa sổ — thay cho cách diễn đạt «chạy trong tiến trình
  Electron» ở quyết định gốc. Lý do: tránh lệch ABI của thư viện native SQLite
  (better-sqlite3) khi chạy trong ruột Electron. Mọi phần còn lại của QĐ-06 giữ nguyên
  (vỏ Electron + bộ cài NSIS + server standalone + thư mục dữ liệu). Thi công đã khai báo
  công khai điểm này trong báo cáo chuẩn bị triển khai.

## QĐ-07 — Điểm B: đích đồng bộ là kho lưu trữ S3 (Cloudflare R2 tham chiếu), 1 object duy nhất
- **Ngày:** 28/11/2026 · **Nguồn:** Anh Đạt chốt qua tin của Kiến trúc sư «CHỐT ĐIỂM B — SERVER
  ĐỒNG BỘ» (SPEC Mục 1 đã cập nhật): dùng kho lưu trữ đám mây tương thích chuẩn S3 theo phương
  án Kiến trúc sư đề xuất, Cloudflare R2 là đích tham chiếu.
- **Quyết định:** Màn Cài đặt đồng bộ theo dạng S3 (endpoint · bucket · Access Key ID + Secret ·
  nút Kiểm tra kết nối); file đồng bộ là đúng 1 object trong bucket, tên object khai trong Cài
  đặt, mặc định `du-lieu-luong.enc`. Tầng vận chuyển ký AWS Signature V4 (region «auto»),
  path-style. Kiểm chứng bước 3 bằng server giả lập cục bộ mô phỏng GET/PUT object. Tạo tài
  khoản/bucket/khóa R2 thật thuộc bước triển khai; khóa truy cập chỉ nhập qua Cài đặt trên từng
  máy, tuyệt đối không vào code/commit/báo cáo. Khóa mã hóa vẫn là mục riêng trong Cài đặt —
  secret S3 không dùng làm khóa mã hóa.

---
## Chốt sổ số hiệu — ĐÓNG BĂNG (tin Kiến trúc sư 17:18 ngày 28/11/2026, bản cuối cùng)
- Kiến trúc sư đã kiểm DECISIONS.md trên đĩa tại commit 0f549f1 và CHẤP NHẬN NGUYÊN TRẠNG, đóng
  băng: QĐ-01 Drizzle · QĐ-02 npm/Next.js · QĐ-03 driver PostgreSQL (lịch sử) · QĐ-04 thay đổi
  kiến trúc · QĐ-05 SQLite 1 file · QĐ-06 Electron · QĐ-07 điểm B (S3 — ghi ở đợt chốt điểm B).
- Chấp nhận này thay thế dòng «QĐ-05 = Electron» trong tin xác nhận cf4d835 và đợt đổi số theo
  tin 17:17 (commit 8ef13ec) — nội dung các quyết định không đổi, chỉ nhãn số; file này đã được
  khôi phục về đúng trạng thái được chấp nhận và ghi chú này là phần bổ sung duy nhất.
- Từ giờ KHÔNG đổi số hiệu thêm vì bất kỳ lý do nào — quyết định mới lấy số tiếp theo (QĐ-08…).

## QĐ-08 — Thêm package exceljs 4.4.0 (ghim đúng phiên bản) cho đọc/ghi Excel
- **Ngày:** 28/11/2026 · **Nguồn:** Kiến trúc sư duyệt phương án A tại tin trả lời điểm dừng package của Thi công (Lát 2) — một lần duyệt dùng cho Lát 2 (đọc bảng công BCC) và Lát 4 (xuất Excel).
- **Phạm vi dùng (theo phán quyết chính thức):** CHỈ đọc xlsx ở Lát 2 + ghi xlsx ở Lát 4.
- **Điều kiện kèm theo:** ghim đúng phiên bản 4.4.0 (không dùng dải ^ — đã kiểm trên package.json);
  mục bằng chứng npm audit ở bước triển khai trên máy Windows bao gồm cả exceljs và cây phụ
  thuộc của nó; nếu tại đó xuất hiện cảnh báo nghiêm trọng không xử lý được thì quay lại Kiến
  trúc sư phân xử lại (phương án C là dự phòng đã tính trước) — Thi công không tự đổi.
- **Loại:** phương án B (xlsx/SheetJS bản npm — cũ, có khuyến cáo bảo mật) và phương án C (tự viết bộ đọc xlsx — rủi ro đọc sai số liệu lặng lẽ trong app lương).

## Ghi chú làm rõ — Lát 4 (28/11/2026, Kiến trúc sư chấp nhận khi đối chiếu Lát 4 ĐẠT lớp 3)
- **Xuất PDF của tab Bảng lương:** yêu cầu «xuất PDF (từng phiếu / gộp)» của bản chi tiết được
  đáp ứng bằng **bản in định dạng sẵn qua hộp thoại In/Lưu PDF** của trình duyệt/Electron —
  mỗi phiếu một trang A4, người dùng nhận được file PDF đúng các phiếu đã chọn. GĐ1 không
  sinh file PDF trực tiếp từ máy vì repo không có thư viện PDF trong danh sách package đã
  khóa và Thi công giữ kỷ luật không tự thêm package. Việc sinh PDF trực tiếp không qua hộp
  thoại in là việc của một phán quyết package riêng ở giai đoạn sau, chỉ làm nếu anh Đạt yêu cầu.
- **Trường «Tên đơn vị» ở Cài đặt:** tên đơn vị in ở đầu phiếu là trường khai báo của đơn vị
  dùng app, lưu ở cấu hình máy (không đi theo file dữ liệu khi đồng bộ); để trống thì không
  in. Đúng tinh thần nhãn trắng: app không mang sẵn tên đơn vị nào.

## QĐ-09 — Thay đổi kiến trúc số 2: chuyển hẳn sang web + lớp dữ liệu libSQL (thay thế QĐ-04, QĐ-06, QĐ-07; sửa dạng QĐ-05)
- **Ngày:** 05/12/2026 · **Nguồn:** Quyết định kiến trúc số 2 + SPEC-WEB.md (HIỆU LỰC — anh Đạt duyệt
  toàn văn 05/12/2026, chốt hosting hai chặng lúc 11:18) + Phiếu N-01 Lát W1 của Kiến trúc sư.
  Số hiệu QĐ-01…QĐ-08 giữ nguyên theo luật đóng băng; mục này chỉ GHI quyết định mới, không sửa
  nội dung các mục cũ (QĐ-04/06/07 còn trong file làm lịch sử).
- **Quyết định:** App là ứng dụng web; dữ liệu ở MỘT nguồn duy nhất phía máy chủ. Lớp dữ liệu đổi
  driver better-sqlite3 → **@libsql/client 0.18.0 + Drizzle bản libsql** (QĐ-01 giữ nguyên) — cùng
  một driver cho Chặng 1 (Turso trên Vercel) và Chặng 2 (libSQL trên VPS công ty); kết nối chỉ qua
  biến môi trường DATABASE_URL / DATABASE_AUTH_TOKEN; bản web không còn module native. QĐ-05 đọc
  theo dạng mới: «SQLite» nay ở dạng libSQL tương thích.
- **Gỡ hẳn:** vỏ Electron + bộ cài (QĐ-06 hết hiệu lực) · đồng bộ S3 + nút Đồng bộ + Cài đặt đồng bộ
  (QĐ-07 hết hiệu lực — R2 chỉ còn vai trò kho sao lưu ở tầng vận hành, Lát W3) · vai trò máy + cổng
  MACHINE_VIEW_ONLY + file cấu hình máy.
- **Làm mới:** cổng chỉ-xem THEO TÀI KHOẢN (cờ view_only trên tài khoản; chặn ở tầng service, mã lỗi
  ACCOUNT_VIEW_ONLY) · giới hạn đăng nhập sai (khóa tạm thời) · tên đơn vị chuyển từ cấu hình máy
  vào DB (bảng app_settings) · sao lưu trong app = JSON (đường khôi phục phụ), sao lưu chính là sao
  lưu tự động hằng ngày ở tầng vận hành (dựng ở Lát W3).
- **Trạng thái:** ĐÃ THI CÔNG ở Lát W1 (migration 0004: users.view_only + bảng app_settings);
  nghiệm thu của lát theo SPEC-WEB Mục 8.

## QĐ-10 — Thay đổi số 3: khung tính + trình bày theo bản mẫu Phong Excel, giữ khoản DNME có thật (05/12/2026)

- **Nguồn:** Quyết định thay đổi số 3 của anh Đạt (duyệt từng phần + chốt tổng hợp 05/12/2026) —
  văn bản: ~/workspace/app-luong-cham-cong/THAY-DOI-SO-3.md + SPEC-KHUNG-TINH-MOI.md (hiệu lực
  cùng quyết định). Quan hệ với QĐ-09: nền web GIỮ NGUYÊN (Vercel/Turso, tài khoản, cổng
  chỉ-xem, nhật ký) — chỉ thay nghiệp vụ bên trong.
- **Thay thế:** khung tính của CHI-TIET-TAB-TINH-LUONG (mô hình ngày công duy nhất:
  đơn giá ngày × hl, hl = lv + P + L · phụ cấp cộng thẳng theo tháng, gộp chịu thuế/không
  chịu thuế · tăng ca MỘT hệ số, phần (hệ số − 1) miễn thuế · nghỉ không lương ≥ 14 ngày
  thì không đóng BH cả hai phía) · cơ chế tham số của CHI-TIET-TAB-CHE-DO (một màn Cài đặt
  giá trị hiện hành, sửa áp dụng ngay; bỏ hiệu lực theo tháng + cột căn cứ) · danh mục trường
  của CHI-TIET-MUC-NHAN-VIEN (bỏ CCCD, người phụ thuộc chỉ giữ con số, thêm mã số thuế) ·
  mẫu phiếu của CHI-TIET-TAB-BANG-LUONG (theo Mục 5 SPEC mới) · bố cục CHI-TIET-DASHBOARD
  (Phần 8 quyết định). Bộ ca số khóa khung cũ + tổng kỳ 11/2026 50.936.538đ HẾT vai trò đáp
  án (hồ sơ lịch sử GĐ1/W1/W2); đáp án nghiệm thu mới = 3 ca A/B/C ở Mục 7 SPEC mới.
- **Giữ nguyên:** 3 cơ chế đặc thù DNME (ngày 0 ăn hạn phép 12 ngày theo thứ tự thời gian ·
  tạm ứng vượt thành nợ trừ kỳ sau, thực lãnh tối thiểu 0 · thưởng Tết đợt riêng, thuế cộng
  vào tháng trả) · chờ việc 50% theo ngày · trực đêm ×1,5 · quy trình chốt kỳ/đóng băng ·
  import Excel BCC · xuất PDF/ảnh/Excel · nhật ký xem phiếu · 4 khoản phụ cấp làm dữ liệu.
- **Trạng thái:** ĐÃ THI CÔNG gói ĐK-1 (lõi tính) — migration 0005 (bỏ cột cccd + bảng
  dependents, đếm ngược số phụ thuộc vào cột dependents_count, thêm tax_code); tham số tính
  chuyển sang bảng app_settings (tiền tố calc.) qua service calc-settings; bảng
  regime_parameters giữ nguyên trong DB làm hồ sơ lịch sử, không còn được đọc. Gói ĐK-2
  (trình bày phiếu + Dashboard) làm tiếp theo phiếu.
