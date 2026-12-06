# PROGRESS.md — App Tính lương & Chấm công
(Mẫu theo Chuẩn DNME v1.3, H-01. Cập nhật ở MỌI bàn giao task.)

## Trạng thái hiện tại
- Số hiệu quyết định ĐÃ ĐÓNG BĂNG (tin Kiến trúc sư 17:18, 28/11/2026 — bản cuối cùng, các
  dòng cũ trong file này nhắc số theo các đợt chốt trung gian, đọc theo chốt này): QĐ-04 = thay
  đổi kiến trúc · QĐ-05 = SQLite 1 file · QĐ-06 = Electron · QĐ-07 = điểm B đồng bộ S3.
- Checkpoint/commit: git main — scaffold (a) · (b)–(f) bản web cũ · dừng kiến trúc cũ ·
  QĐ-05 + AGENTS kiến trúc mới · Lát 1 sửa đổi (b')–(g') (commit cuối)
- Kiểm chứng gần nhất: 28/11/2026 ~16:55 (+07) — lint ĐẠT (0 lỗi, 0 cảnh báo) · typecheck ĐẠT ·
  test 24/24 ĐẠT (3 file) · build ĐẠT (có output standalone cho đóng gói) · chạy thật cổng 3100:
  đăng nhập, Nhân viên, Cài đặt, đồng bộ đẩy lên đầu nhận kiểm thử thành công, 4 ảnh chụp đã tự xem.
  npm audit: Kiến trúc sư đã phán quyết 28/11/2026 — registry bị chặn ở cả hai môi trường
  (không phải lỗi Thi công); điểm này là MỤC CHỜ BẰNG CHỨNG BẮT BUỘC TẠI BƯỚC TRIỂN KHAI TRÊN
  MÁY THẬT, không chặn lát.
- Giai đoạn: GĐ1 · Lát 1 SỬA ĐỔI theo Thay đổi kiến trúc số 1 — (b')–(g') đã thi công, chờ QC +
  Kiến trúc sư nghiệm thu · (h') đóng gói Windows: ĐÃ TRÌNH phương án Electron, CHỜ DUYỆT, chưa làm.

## ĐÃ XONG
- Kiến trúc cũ (web + PostgreSQL): đã dừng hẳn theo chỉ thị 28/11/2026 (QĐ-04); phần nghiệp vụ và
  bằng chứng test của bản cũ được port sang kiến trúc mới, không làm lại từ đầu.
- (b') Tầng dữ liệu 1 file SQLite: toàn bộ dữ liệu ở .data/data.db (thư mục qua APP_DATA_DIR);
  Drizzle đổi dialect pg→sqlite (QĐ-05); bỏ PostgreSQL/PGlite; migration viết lại cho SQLite.
  Cấu hình máy ở app-config.json RIÊNG ngoài file dữ liệu.
- (c') Đăng nhập cục bộ 2 vai (mật khẩu băm trong file dữ liệu) + cổng vai trò máy ở tầng service:
  Máy xem bị từ chối mọi thao tác ghi (MACHINE_VIEW_ONLY) kể cả tài khoản Quản trị — có test riêng.
- (d')(e') Nhân viên + Chế độ: giữ nguyên toàn bộ luật đã khóa, chạy trên SQLite — 16 test cũ
  chuyển sang và đạt toàn bộ (gồm test hồi quy đọc hồ sơ theo id).
- (f') Nền đồng bộ: màn Cài đặt (vai trò máy · địa chỉ server · mã truy cập · khóa mã hóa) ·
  nút Đồng bộ luôn thấy trên khung app · cơ chế so mốc: server mới hơn → tải về, máy mới hơn →
  đẩy lên, cả hai cùng đổi → XUNG ĐỘT cảnh báo không tự ghi đè (người dùng chọn bản giữ lại,
  bản còn lại lưu dự phòng có dấu thời gian) · file rời máy mã hóa AES-256-GCM · máy chưa từng
  đồng bộ thì nhận bản server làm mốc đầu · mọi lần đồng bộ ghi nhật ký (SYNC_PUSH/PULL/CONFLICT/
  OK/FAIL). Đầu nhận file cục bộ scripts/sync-test-server.mjs ghi rõ TEST-ONLY.
- (g') Sao lưu/khôi phục = file dữ liệu: tải data.db về / tải file .db lên thay thế (chỉ Quản trị,
  bắt buộc xác nhận, kiểm tra file hợp lệ trước khi thay, file cũ tự lưu dự phòng, ghi nhật ký + sổ).

## ĐANG LÀM
- PHẦN BỔ SUNG theo phán quyết Kiến trúc sư 28/11/2026 (bản trước bị trả CHƯA ĐẠT vì thi công theo
  kiến trúc cũ): ĐÃ LÀM XONG — QĐ-04 «Thay thế QĐ-03» ghi đúng phán quyết (QĐ-05 ghi chú đã gộp);
  hai tham số được cấp số đã nạp (lương cơ sở 2.340.000 từ 07/2024 + 2.530.000 từ 07/2026; lương tối
  thiểu vùng I 4.960.000 từ 07/2024 + 5.310.000 từ 01/2026 — trần do app tự suy 20×, không ghi cứng);
  xuất/khôi phục JSON khôi phục lại làm sao lưu dự phòng BỔ SUNG (sao lưu chính vẫn là file dữ liệu);
  ảnh bổ sung: 06 thông báo XUNG ĐỘT trên giao diện, 07 Chế độ có 2 tham số mới. Test 23/23.
  Chờ QC của dự án mở theo phán quyết.
- Phán quyết Kiến trúc sư 28/11/2026 (đợt sau): phương án đóng gói + đồng bộ ĐƯỢC DUYỆT —
  QĐ-05 ghi vào DECISIONS.md (Electron + electron-builder/NSIS; thư mục dữ liệu
  %APPDATA%\TinhLuongChamCong\); Mục 4 tài liệu phương án đã sửa: khóa mã hóa là mục RIÊNG
  trong Cài đặt, không suy từ mã truy cập (code đã đúng sẵn dạng này); màn Cài đặt có thêm nút
  «Kiểm tra kết nối» (ảnh 08, kiểm sống đạt). Bước 1–3 của phương án đã xong từ trước; bước 4
  (build bộ cài trên máy Windows thật cùng QC) chờ Kiến trúc sư điều phối máy + thời điểm.
  ĐIỂM B ĐÃ CHỐT (28/11/2026): đích đồng bộ = kho S3 (Cloudflare R2 tham chiếu), 1 object
  `du-lieu-luong.enc` trong bucket — ĐÃ THI CÔNG: Cài đặt dạng S3 (endpoint/bucket/object/
  access key/secret + nút kiểm tra kết nối), vận chuyển ký SigV4, server giả lập cục bộ mô
  phỏng GET/PUT object, test 24/24 giữ xanh, kiểm sống đẩy object mã hóa lên giả lập đạt
  (ảnh 09). Tạo tài khoản/bucket/khóa R2 thật: thuộc bước triển khai cùng anh Đạt/QC.

## BỊ CHẶN
- npm audit: mục chờ bằng chứng tại bước triển khai trên máy thật (phán quyết Kiến trúc sư
  28/11/2026 — registry chặn ở mọi môi trường hiện có, không phải lỗi Thi công).
- (h') đóng gói Windows chưa làm: chờ Kiến trúc sư duyệt phương án Electron đã trình 28/11/2026.

## Vấn đề đã biết
- Hai bài học đồng bộ đã ghi lessons.md: mốc đồng bộ phải chốt hash sau lần ghi nhật ký cuối;
  máy chưa có mốc chung không được tính là «đã sửa dữ liệu» (quy tắc mốc đầu).
- Dữ liệu chạy thử nằm ở .data/ (không vào git): 2 tài khoản mẫu + 3 nhân viên hư cấu + cấu hình
  đồng bộ trỏ vào đầu nhận kiểm thử cục bộ cổng 4199 — chỉ phục vụ QC, không phải dữ liệu thật.
- Server đồng bộ THẬT (địa chỉ + mã truy cập production) chưa được chỉ định — app đã có màn cài
  đặt để nhập khi có; kiểm chứng đồng bộ hiện dùng đầu nhận kiểm thử cục bộ theo đúng phạm vi brief.

## Bước kế tiếp (theo thứ tự)
1. QC kiểm Lát 1 sửa đổi trên bản chạy thật + ảnh ở ~/workspace/app-luong-cham-cong/screenshots-lat1-sua-doi/
2. Kiến trúc sư duyệt phương án đóng gói (h') → Thi công làm đóng gói Electron + build thử Windows cùng QC
3. Tại bước triển khai trên máy thật: chạy npm audit và bổ sung bằng chứng (mục chờ bắt buộc)
4. Lát 2 — Chấm công (chờ brief riêng)

## Cập nhật tối 28/11/2026 (bổ sung — các mục này lẽ ra đã ghi ở 3 commit trước, nay ghi bù và đã kiểm lại trên đĩa)
- **Phiếu sửa nhỏ sau QC (commit f575db3):** Lát 1 sửa đổi ĐẠT lớp 2 (QC). Đã sửa 2 điểm:
  gieo khung lễ mặc định 11 ngày khi một năm trống được mở lần đầu (ngày Âm quy đổi bằng
  lịch Âm Việt Nam — 2026: mùng 1 Tết 17/02, Giỗ Tổ 26/04; không gieo đè, không gieo lại
  khi người dùng đã xóa hết, Máy xem không tự gieo) và server giả lập S3 nay xác thực
  chữ ký SigV4 thật. Test 29/29 tại thời điểm đó; ảnh 10.
- **Lát 2 — Tab Chấm công (commit 38754e2):** thi công trọn theo Phiếu N-01 Lát 2 — bảng
  công tháng 3 chế độ xem · import Excel BCC bằng exceljs (QĐ-08) có xem trước đối chiếu
  cột tổng · quy luật ngày 0 ăn hạn mức phép cộng dồn năm · tăng ca tự xếp 3 loại theo
  lịch · chờ việc theo ngày / trực đêm theo giờ · chấm nhanh/chép ngày/hoàn tác · khóa
  theo kỳ. Ca khóa trên FILE THẬT: đúng 19 công. Test 42/42 · ảnh 11/12/13. Chờ Kiến trúc
  sư đối chiếu lớp 3 rồi QC kiểm lớp 2.
- **Bước 4 — Triển khai máy kế toán (commit f155d65): TRẠNG THÁI — Bước 4 đã sẵn sàng,
  chờ buổi máy thật.** Cấu hình Electron/NSIS hoàn chỉnh trong repo (lệnh gọn:
  `npm run dist:win`); tài liệu docs/HUONG-DAN-TRIEN-KHAI-WINDOWS.md từng bước có kết
  quả mong đợi, gồm bước npm audit làm bằng chứng và phần anh Đạt tạo R2 + cấp khóa
  (khóa chỉ nhập tại máy). Đã kiểm tới mức Linux cho phép (standalone chạy thật, tạo
  data.db đúng thư mục, đăng nhập 200); build .exe và cài đặt chỉ kiểm chứng được trên
  Windows trong buổi triển khai. QC đã xác nhận sẽ rà soát tài liệu trước buổi.

## Phiếu sửa QC-L2-01 (28/11/2026) — khôi phục sao lưu JSON toàn vẹn
- Căn nguyên (QC xác minh): restoreBackupJson xóa dữ liệu cũ nhưng không xóa các bảng
  chấm công (tham chiếu nhân viên) → lỗi khóa ngoại giữa chừng; toàn bộ khôi phục không
  nằm trong giao dịch nên lần khôi phục hỏng đã xóa mất lịch sử mức tiền.
- Đã sửa: (1) kiểm tra file TRƯỚC khi chạm dữ liệu — đủ bảng, mọi dòng là object, khóa
  ngoại trong file tự khớp (dòng con phải trỏ tới nhân viên có trong file); (2) toàn bộ
  xóa + nạp lại trong ĐÚNG MỘT giao dịch (driver SQLite chạy đồng bộ, lệnh .run() trong
  tx) — lỗi giữa chừng quay lui toàn bộ; (3) thứ tự xóa an toàn khóa ngoại: ô công →
  người phụ thuộc → lịch sử mức tiền → nhân viên → các bảng còn lại.
- Test mới src/tests/backup-restore.test.ts (4 ca): khôi phục có dữ liệu chấm công khớp
  bản xuất (tổng công 1,5 · chờ việc 0,5) · file thiếu bảng → báo lỗi, dữ liệu không đổi
  một dòng · file chết GIỮA giao dịch (trùng khóa khi nạp, sau khi xóa đã chạy) → quay
  lui toàn bộ, lịch sử mức tiền còn nguyên · dòng con trỏ nhân viên không có trong file
  → chặn ở bước kiểm tra trước. Toàn suite 46/46 (7 file) · lint/typecheck/build đạt.
- Rà đường khôi phục file .db (điểm 4 của phiếu): KHÔNG có cùng mẫu lỗi — đường này kiểm
  tra file hợp lệ trước, lưu dự phòng file hiện tại trước khi thay, và thay TOÀN BỘ file
  một lần (không xóa/nạp từng bảng) nên không tồn tại trạng thái chạy dở; đường kéo dữ
  liệu đồng bộ về cũng cùng hình (giải mã + kiểm tra trước, file bị thay được giữ làm
  bản dự phòng có dấu thời gian).

## Phiếu sửa QC-L2-02 (28/11/2026) — ô ngoài khoảng làm việc bị khóa ở tầng service
- QC-L2-01 đã ĐẠT và đóng (phán quyết delta: đủ 3 điều kiện, gồm ca chết giữa chừng
  dựng độc lập). Lỗi mới QC-L2-02: sửa ô qua API cho ngày TRƯỚC ngày vào làm vẫn được
  lưu (hàm sửa ô không kiểm tra khoảng làm việc).
- Đã chặn ở tầng service cho MỌI đường ghi ô: sửa ô (mới thêm — từ chối 422
  DAY_OUT_OF_RANGE, cả trước ngày vào và sau ngày nghỉ) · xác nhận import (xem trước
  LOẠI ô ngoài khoảng khỏi dữ liệu xác nhận + liệt kê công khai «Bỏ qua N ô ngoài
  khoảng làm việc» trong modal; applyImport có hậu thủ bỏ qua ngày ngoài khoảng kể cả
  khi payload bị đưa thẳng) · hoàn tác (ngày đã ra ngoài khoảng thì xóa ô thay vì ghi
  lại giá trị cũ ra ngoài khoảng). Chấm đủ công + chép ngày: đã chặn sẵn từ trước,
  nay có test chứng minh.
- Test mới 5 ca trong attendance.test.ts: sửa ô trước ngày vào bị từ chối + dữ liệu
  không đổi · sau ngày nghỉ bị từ chối (QC chưa dựng được ca này ở lượt trước) ·
  import bỏ qua + liệt kê · chấm đủ công/chép ngày không ra ngoài khoảng · đổi ngày
  vào làm sớm hơn tổng giữ đúng, muộn hơn thì ô ngoài khoảng bị bỏ qua trong tổng.
  Toàn suite 51/51 (7 file) · lint/typecheck/build đạt.

## Lát 3 — Phụ cấp + Tính lương (28/11/2026, phiếu N-01)
- Phụ cấp: 4 khoản chính thức (Ăn trưa · Xăng xe · Trách nhiệm · Quản lý) gieo sẵn; gán theo
  khoảng tháng hiệu lực; mức tiền THÁNG theo hiệu lực (mức riêng đè mức chung; đặt mức mới
  tự đóng khoảng cũ ở tháng trước); 2 cờ chịu thuế / vào căn cứ BH sửa được. Ăn trưa chịu
  thuế phần vượt hạn mức ăn ca của tab Chế độ.
- Tính lương: hàm tính thuần (mọi tham số đọc từ tab Chế độ — tỉ lệ/trần BH tự suy từ
  lương cơ sở + lương tối thiểu vùng, giảm trừ + biểu thuế theo tháng hiệu lực, hệ số
  tăng ca/chờ việc/trực đêm, ngày công chuẩn). Công nhật: lương ngày × (W + S×200% +
  H×300%) + phép ×100% + lễ không đi làm ×1. Lương tháng: trả đủ trừ (lương÷26) ×
  (U + phần thiếu nửa công), chủ nhật/lễ cộng thêm ngoài. Phụ cấp = (tiền tháng ÷ 26)
  × (W+S+H). Tạm ứng vượt → thực lãnh 0, phần thừa thành nợ tự trừ kỳ sau. Làm tròn
  từng dòng đến đồng, trung gian không làm tròn.
- Quy trình kỳ: kiểm tra đầu vào (ô chưa chấm · thiếu căn cứ BH · phụ cấp đã gán chưa
  nhập mức · thiếu tham số) → tính thử → chốt kỳ (đóng băng phiếu JSON + khóa bảng công
  bằng cơ chế Lát 2; chốt lại thì phiếu cũ đánh dấu thay thế, mang số lần chốt) → hủy
  chốt bắt buộc lý do + ghi nhật ký + mở khóa bảng công.
- Cổng cứng ĐẠT: cả 7 ca số khóa của bản chi tiết Tính lương ra đúng từng đồng trong
  test tự động (công nhật 12.500.000 · lương tháng 7.500.000 · tăng ca 1.000.000 ·
  trực đêm 1.500.000 + chờ việc 800.000 · thuế 1.500.000 · phép cộng dồn năm · lễ
  công nhật · tạm ứng vượt 5tr/6tr → 0 + nợ 1.000.000) + ca khóa phụ cấp (1.300.000 →
  50.000/ngày; 20 công = 1.000.000; Quản lý 2.600.000 × 13 công = 1.300.000).
- Sao lưu JSON đã bổ sung đủ 6 bảng mới (thứ tự xóa an toàn khóa ngoại + kiểm tra
  khóa ngoại trước — áp dụng bài học QC-L2-01 ngay từ đầu).
- Test 64/64 (8 file) · lint/typecheck/build đạt. Ảnh 14 (tính thử) · 15 (phiếu công
  nhật NV03: 12.500.000 lương chính) · 16 (phiếu lương tháng NV01) · 17 (sau chốt kỳ).

## Lát 4 — Bảng lương + Dashboard (28/11/2026, phiếu N-01 — lát cuối GĐ1)
- Bảng lương: chỉ đọc phiếu ĐÃ ĐÓNG BĂNG ở Lát 3 (không tính lại dòng tiền nào);
  bảng tổng của kỳ + phiếu chi tiết từng người hiện đủ căn cứ × đơn giá/hệ số = số tiền
  (công, phụ cấp, bảo hiểm kèm căn cứ × 10,5%, thuế kèm thu nhập chịu thuế và giảm trừ,
  quỹ phép còn lại). Chọn 1/nhiều người để xuất. Mọi lần mở phiếu ghi nhật ký
  PAYSLIP_VIEW (ai xem phiếu của ai, kỳ nào).
- Xuất: PDF qua trang in chuyên dụng (mỗi phiếu 1 trang A4, gộp nhiều phiếu, không
  dòng ký nhận, nhãn trắng) — app không thêm package PDF ngoài danh sách khóa, dùng
  hộp thoại In/Lưu PDF của trình duyệt/Electron; ảnh PNG từng phiếu vẽ bằng canvas
  (gửi Zalo); Excel tổng hợp của kỳ và Excel tổng hợp năm bằng exceljs (QĐ-08),
  mọi lần xuất Excel cũng ghi nhật ký.
- Thưởng Tết: đợt riêng theo năm + ngày trả; tiền nhập tay hoàn toàn từng người;
  phiếu Tết riêng (xem có ghi nhật ký); thuế của thưởng cộng vào thu nhập tính thuế
  của tháng trả qua đầu vào tính lương (dòng thông tin trên phiếu tháng, KHÔNG cộng
  vào tổng thu nhập/thực lãnh tháng — trả riêng bằng phiếu Tết). Ca số test: lương
  tháng 20.000.000đ + thưởng Tết 10.000.000đ trả trong tháng → thuế 172.500đ →
  845.000đ đúng biểu lũy tiến 2026.
- Tổng hợp năm: cộng dọc các kỳ đã chốt của năm + thưởng Tết của năm đó, xuất Excel
  phục vụ quyết toán.
- Dashboard (trang chính): khối kỳ hiện tại + trạng thái; cảnh báo suy ra từ dữ
  liệu thật (chưa có bảng công · còn ô trống · chênh lệch import chưa khớp · thiếu
  căn cứ bảo hiểm · kỳ trước chưa chốt · còn nợ tạm ứng · hết phép) — mỗi cảnh báo
  là liên kết tới đúng màn sửa; tổng chi phí nhân sự thật = tổng thu nhập + bảo hiểm
  công ty đóng + chênh lệch kỳ trước; số kỳ chưa chốt luôn gắn nhãn «tạm tính»;
  biểu đồ đường tổng chi phí 12 tháng gần nhất (chỉ kỳ đã chốt, ấn điểm → bảng lương
  kỳ đó); khối nhân sự hiện tại; hoạt động gần đây từ nhật ký.
- Cài đặt có thêm trường «Tên đơn vị» (in ở đầu phiếu; để trống thì không in — đúng
  luật nhãn trắng; lưu ở cấu hình máy, không đi theo dữ liệu đồng bộ).
- Test 72/72 (9 file) · lint/typecheck/build đạt. Ảnh 18 (bảng lương kỳ đã chốt) ·
  19 (phiếu chi tiết NV03 đủ căn cứ) · 20 (bản in gộp) · 21 (Dashboard: cảnh báo nợ
  tạm ứng + tạm tính + biểu đồ).

- Đối chiếu Kiến trúc sư 28/11/2026: Lát 4 ĐẠT lớp 3 (tự chạy lại 72/72 đạt). Hai ghi nhận đã vào DECISIONS.md (mục «Ghi chú làm rõ — Lát 4»): PDF qua hộp thoại in được chấp nhận cho GĐ1; trường Tên đơn vị ở Cài đặt được chấp nhận. Chờ QC lớp 2 cho Lát 4 — đạt nữa là GĐ1 hoàn tất phần mềm.

## Sửa delta QC Lát 4 (28/11/2026) — QC-L4-01 + QC-L4-02
- QC-L4-01: Dashboard lấy nhầm lần import CŨ NHẤT của tháng (danh sách import xếp
  mới → cũ, code lấy phần tử cuối). Đã sửa lấy đúng lần import MỚI NHẤT. Test đủ hai
  chiều: lần mới nhất khớp + lần cũ lệch → KHÔNG báo; thêm lần mới nhất lệch → báo
  và liên kết tới tab Chấm công của tháng.
- QC-L4-02: ảnh PNG dùng bộ dựng rút gọn riêng nên thiếu căn cứ từng dòng. Đã dựng
  MÔ HÌNH HIỂN THỊ PHIEU DUY NHẤT (src/features/payslips/slip-model.ts): màn hình,
  bản in/PDF và ảnh PNG cùng đọc từ một mô hình (đủ dòng, đủ căn cứ × đơn giá/hệ số);
  PNG chỉ khác cách vẽ, có tách dòng theo chiều rộng để không tràn chữ. Test ở mức
  mô hình: tập dòng sinh ảnh = tập dòng phiếu chuẩn, gồm căn cứ lương chính (tách
  CN ×200%, lễ ×300%), tăng ca (đơn giá giờ), thuế (thu nhập chịu thuế + giảm trừ +
  phụ thuộc). Ảnh thật sau sửa: 22-phieu-png-nv01.png — khớp phiếu màn hình từng dòng.
- Test 76/76 (10 file) · lint/typecheck/build đạt.

## KHÉP GĐ1 — 28/11/2026 (Kiến trúc sư thông báo)
- QC kiểm delta Lát 4: ĐẠT toàn bộ gói. PHẦN MỀM GĐ1 CHÍNH THỨC HOÀN TẤT — cả 4 lát
  đã đóng ở cả ba lớp kiểm chứng (Thi công tự kiểm 76/76 · QC lớp 2 · Kiến trúc sư lớp 3).
- Trạng thái từ lúc này: CHỜ BUỔI TRIỂN KHAI trên máy kế toán (anh Đạt xếp lịch).
  Tới lúc đó Kiến trúc sư phát phiếu triển khai: build bộ cài trên máy Windows thật
  theo tài liệu đã được QC rà soát khép, tạo kho Cloudflare R2, chạy npm audit làm
  bằng chứng bắt buộc, cài máy xem cho máy anh Đạt.
- Không còn việc code nào đang mở. Các mục hoãn (danh sách chuyển khoản ngân hàng,
  Quản lý theo cấp bậc, nhập công từ ảnh, 2 kỳ lương/tháng) và danh sách trau chuốt
  sau GĐ1 giữ nguyên như đã ghi trong hồ sơ dự án.

## Buổi triển khai 29/11/2026 — kết quả npm audit và PHÁN QUYẾT CUỐI của Kiến trúc sư
- Anh Đạt chạy npm audit trên máy Windows (bằng chứng bắt buộc của Bước 2 tài liệu
  triển khai; môi trường Thi công/Kiến trúc sư vẫn bị registry chặn policy_denied):
  toàn bộ 30 vulnerabilities (14 moderate · 13 high · 3 critical); chỉ tính thư viện
  chạy thật (--omit=dev): 6 (3 moderate · 3 high · 0 critical). Cả 3 mục critical đều
  ở công cụ đóng gói/kiểm thử (tar qua electron-builder/node-gyp · tinypool qua
  vitest) — không đi vào bản cài. Buổi đã DỪNG đúng điều kiện QĐ-08, không ai chạy
  «npm audit fix --force», không tự đổi package.
- PHÁN QUYẾT CUỐI (Kiến trúc sư, 29/11/2026): ĐIỀU KIỆN DỪNG ĐƯỢC GỠ, điều kiện
  tiên quyết duy nhất là mục (c) dưới đây.
  (a) drizzle-orm mức high (GHSA-gpj5-g38j-94v9 — thoát định danh SQL): CHẤP NHẬN
      CÓ GHI HỒ SƠ cho đợt này, kèm điều kiện 1 = bản xác nhận bằng chứng cứ code
      (xem ngay dưới) và điều kiện 2 = lát nâng cấp sau triển khai (xem danh sách
      việc sau GĐ1 bổ sung).
  (b) postcss mức high qua Next: CHẤP NHẬN CÓ GHI HỒ SƠ — PostCSS chỉ xử lý CSS
      của chính app ở bước build; app không xử lý CSS người dùng lúc chạy; xử lý
      dứt điểm khi nâng Next ở giai đoạn sau.
  (c) electron mức high: BẮT BUỘC NÂNG BẢN VÁ TRƯỚC KHI ĐÓNG GÓI — ghim electron
      39.2.7 → 39.8.10 (bản 39.x mới nhất tại thời điểm phán quyết, đã kiểm qua
      npm view). ĐÃ SỬA GHIM trong package.json (commit kèm mục này); package-lock
      sẽ được npm install làm mới tại máy triển khai. Tại máy triển khai: npm
      install → chạy lại cả 2 lệnh audit → chạy TOÀN BỘ test trên máy Windows →
      gửi kết quả về TRƯỚC khi đóng gói. Kỳ vọng electron biến mất khỏi danh sách
      audit; bản vá làm hỏng build/chạy thử thì DỪNG, báo lại, không ép.
      extract-zip (high): xác nhận chỉ dùng lúc cài Electron trên máy build,
      KHÔNG vào bản đóng gói — ghi nhận, không chặn.
  (d) zod mức high (GHSA-mrhx-c7xc-m3w5): CHẤP NHẬN CÓ GHI HỒ SƠ — CVE đi kèm đã
      bị cơ quan cấp số hủy bỏ (hành vi là đặc tính kỳ vọng của thư viện); không
      có bản vá cho dòng 3.x; đầu vào cục bộ của chính người dùng. Kèm lát nâng
      cấp zod 4 sau triển khai (làm cùng nhịp lát drizzle).
  (e) Sau khi (c) kiểm chứng xong và (a)-điều kiện-1 đã nộp: buổi ĐƯỢC đi tiếp
      bước đóng gói theo tài liệu.
- MỤC «CHẤP NHẬN RỦI RO AUDIT — BUỔI TRIỂN KHAI GĐ1» (ghi theo phán quyết):
  drizzle-orm high — chấp nhận (lý do: đường khai thác cần định danh do đầu vào
  kiểm soát, không tồn tại trong app — đã chứng thực bằng rà code dưới đây; app
  cục bộ một người dùng; nâng cấp tại máy người dùng ngoài pipeline kiểm chứng
  còn tệ hơn) · postcss high — chấp nhận (chỉ chạy ở bước build với CSS của app)
  · zod high — chấp nhận (CVE đã hủy; không bản vá dòng 3.x; đầu vào cục bộ) ·
  uuid moderate qua exceljs — dưới ngưỡng dừng QĐ-08 · nhóm công cụ phát
  triển/đóng gói (gồm cả 3 critical: tar, tinypool; app-builder-lib,
  builder-util-runtime, @vitest/mocker, esbuild, glob/minimatch) — chỉ chạy trên
  máy build, không vào bản cài · extract-zip high — chỉ dùng lúc cài Electron
  trên máy build, không vào bản đóng gói.
- (a)-ĐIỀU KIỆN-1 — BẢN XÁC NHẬN BẰNG CHỨNG CỨ CODE (Thi công rà 29/11/2026,
  toàn bộ src/, ngoài thư mục test): KHÔNG có bất kỳ vị trí nào dùng sql``
  template, sql.raw hay sql.identifier của Drizzle; toàn bộ câu truy vấn xây bằng
  query builder với định danh (bảng/cột) là tham chiếu schema cố định trong code.
  Mọi orderBy đều là asc()/desc() trên cột schema cố định (27 vị trí trong các
  service) — KHÔNG có sắp xếp/lọc động theo tham số yêu cầu; không có mã nào đọc
  tham số sort/order/column từ request. Lệnh prepare duy nhất (sync.ts, kiểm tra
  file dữ liệu) dùng chuỗi SQL hằng số với danh sách tên bảng cố định, không tham
  số. KẾT LUẬN: mọi định danh SQL cố định trong code; đầu vào người dùng chỉ đi
  qua giá trị tham số hóa (eq/limit/offset…) sau kiểm tra Zod. Điều kiện 1 ĐẠT —
  phán quyết (a) giữ hiệu lực.
- VIỆC SAU GĐ1 BỔ SUNG (theo phán quyết): (i) lát nâng cấp drizzle-orm lên dòng
  0.45.x — kèm hồi quy toàn bộ + QC khi làm; ĐIỀU KIỆN KÍCH HOẠT CỨNG: phải xong
  lát này TRƯỚC bất kỳ tính năng nào đưa sắp xếp/lọc động theo đầu vào người
  dùng vào app; (ii) lát nâng cấp zod lên dòng 4 — làm cùng nhịp lát drizzle,
  kèm hồi quy toàn bộ + QC.
- Trạng thái buổi: chờ anh Đạt dùng gói code MỚI (đã gồm ghim electron 39.8.10),
  npm install → audit lại 2 lệnh → npm test trên máy Windows → gửi kết quả về;
  đạt mới chạy npm run dist:win đóng gói.

## Phân xử bổ sung 29/11/2026 — kết quả kiểm chứng tại máy Windows sau nâng electron
- Kiểm chứng audit sau nâng: bản vá electron 39.8.10 ĐÃ cài thật — khối electron
  trong audit giảm từ ~46 xuống 12 khuyến cáo, dòng sửa gợi ý đổi thành electron
  45.5.0 (nâng cấp lớn); audit-prod không đổi, đúng 3 mục high đã chấp nhận +
  uuid moderate, không mục mới. Tổng vẫn 30 vì npm đếm theo node thư viện.
- ĐIỂM 1 — 12 khuyến cáo electron còn lại: CHẤP NHẬN CÓ GHI HỒ SƠ (phân xử bổ
  sung của Kiến trúc sư). Kiến trúc sư ghi rõ kỳ vọng «electron biến mất khỏi
  audit» ở phán quyết trước là dự báo của Kiến trúc sư và sai ở chi tiết: bản vá
  đã dọn sạch mọi mục có bản vá trong dòng 39 (46 → 12), 12 mục còn lại không có
  bản vá ở dòng 39.x; mục đích thật của điều kiện (c) — khai thác hết đường vá
  cùng dòng trước khi đóng gói — ĐÃ ĐẠT. 12 mục đều thuộc bề mặt app không dùng
  (webview · extension · mở liên kết ngoài · giao thức tùy chỉnh · iframe/nội
  dung lạ · offscreen · cấp quyền thiết bị cho iframe lạ · 2 mục riêng macOS);
  vỏ app chỉ tải máy chủ cục bộ của chính nó, contextIsolation bật,
  nodeIntegration tắt, không preload. Không nhảy electron 45 trong buổi này.
  RÀNG BUỘC ĐỨNG: chấp nhận này gắn với cấu hình bề mặt hiện tại của vỏ — nếu
  sau này vỏ app thêm bất kỳ bề mặt nào kể trên (nạp nội dung ngoài, webview,
  mở liên kết ngoài, giao thức tùy chỉnh…), chấp nhận TỰ VÔ HIỆU và phải đánh
  giá lại electron trước khi phát hành bản đó.
- ĐIỂM 2 — test trên máy Windows: 76/76 ca đạt, 9/10 file đạt; suite
  sync.test.ts bị FAILED ở bước DỌN DẸP afterAll (fs.rmSync thư mục tạm →
  EPERM trên Windows, dòng 96) — không phải lỗi khẳng định, không liên quan bản
  vá electron. Phiếu sửa nhỏ CẤP TRƯỚC CÓ ĐIỀU KIỆN: chạy lại mà sạch hoàn toàn
  → không sửa, ghi nhận «dọn dẹp chớp nhoáng trên Windows», lấy lần chạy sạch
  làm bằng chứng cổng; vẫn lỗi đúng vị trí đó → được sửa CHỈ src/tests/
  sync.test.ts (3 vị trí rmSync thêm maxRetries: 10, retryDelay: 100), không
  chạm code nghiệp vụ, không nới khẳng định nào; thêm retry mà vẫn lỗi dai
  dẳng → DỪNG báo Kiến trúc sư (rà rò tay cầm file thật). Bằng chứng đóng cổng
  (c) bắt buộc là MỘT lần chạy sạch trọn vẹn trên Windows (10/10 file · 76/76
  ca · không suite FAILED).
- Cả hai điểm xong thì điều kiện tiên quyết của phán quyết audit coi như đóng;
  buổi đi tiếp bước đóng gói theo tài liệu.
- DIỄN BIẾN ĐIỂM 2: lần chạy lại trên máy Windows (13:21, 29/11) VẪN lỗi đúng vị
  trí dọn dẹp afterAll của sync.test.ts (thư mục tạm mới, vẫn 76/76 ca đạt) →
  phiếu sửa nhỏ có điều kiện KÍCH HOẠT. Đã sửa đúng phạm vi phiếu (commit
  70de394): chỉ src/tests/sync.test.ts, 3 vị trí rmSync thêm maxRetries: 10,
  retryDelay: 100 (+ 1 dòng bình luận lý do); không chạm code nghiệp vụ, không
  nới khẳng định. Tự kiểm Linux sau sửa: typecheck đạt, test 10/10 file ·
  76/76 ca. Đang chờ anh Đạt chạy lại trên Windows — lần chạy sạch trọn vẹn là
  bằng chứng đóng cổng (c); nếu vẫn lỗi dai dẳng thì DỪNG, báo Kiến trúc sư rà
  rò tay cầm file thật (không nới retry thêm).
- ĐIỂM DỪNG LEO THANG ĐÃ KÍCH HOẠT (29/11/2026): bản test có retry vẫn FAILED
  đúng afterAll trên Windows (lần 3, vẫn 76/76 ca đạt) → Thi công dừng, rà ra
  NGUYÊN NHÂN GỐC LÀ LỖI CODE APP: isValidDataFile (src/server/services/sync.ts)
  đặt db.close() trong thân try sau prepare — file không hợp lệ làm prepare ném
  lỗi thì close không chạy → rò tay cầm trên file tạm `.validate-*.tmp` trong
  thư mục dữ liệu + file tạm mồ côi (Windows khóa, Linux vô hình nên mọi cổng
  Linux đều qua). Đường kích hoạt trong test: ca khôi phục gọi kiểm tra với
  buffer rác khi máy A là thư mục hiện hành. Trên bản cài thật: mỗi lần tải lên
  file khôi phục không hợp lệ là rò một tay cầm + một file tạm mồ côi trong
  %APPDATA%\TinhLuongChamCong\.
- PHIẾU SỬA RÒ TAY CẦM (Kiến trúc sư cấp 29/11/2026) — ĐÃ SỬA (commit f233ab2):
  (1) isValidDataFile: đưa db.close() vào finally, đóng trước khi unlink, giữ
  nguyên chữ ký/kết quả/hành vi; (2) rà cùng họ TOÀN BỘ mã nguồn: chỉ có 3 vị
  trí new Database — openDb singleton ở src/lib/db/index.ts (kết nối sống lâu,
  đóng qua closeDb/thay thế ở getDb, KHÔNG phải mẫu rò) · createTestDb cùng
  file (in-memory, không file, chỉ dùng trong test, KHÔNG phải mẫu rò) ·
  isValidDataFile (đúng mẫu rò, đã sửa) → không vị trí nào khác phải sửa;
  (3) test hồi quy mới trong sync.test.ts: kiểm tra buffer rác → false và thư
  mục dữ liệu không còn file `.validate-*` (kể cả ca file hợp lệ) — giữ vĩnh
  viễn trong bộ test; thay đổi retry ở file test (70de394) giữ nguyên theo
  phiếu. Tự kiểm Linux: lint · typecheck · build đạt, test 10/10 file · 77/77
  ca (76 cũ + 1 hồi quy). Đang chờ Kiến trúc sư đối chiếu lớp 3 → phiếu QC
  delta → QC đạt → gói mới cho anh Đạt chạy lại trên Windows đóng cổng (c),
  kỳ vọng sạch trọn vẹn 10/10 · 77/77.
- QC DELTA SỬA RÒ TAY CẦM: **ĐẠT — lỗi đóng** (29/11/2026; phán quyết
  ~/workspace/app-luong-cham-cong/QC-PHAN-QUYET-DELTA-RO-TAY-CAM.md). QC kiểm
  hai họ file rác ×3 lần qua đường khôi phục thật: đều từ chối 422, thư mục dữ
  liệu sạch tuyệt đối; khôi phục hợp lệ + đồng bộ kéo file hỏng không hồi quy;
  kiểm chéo độc lập khớp bản rà 3 vị trí. Đã đóng gói triển khai mới từ đầu
  repo 491d32c gửi anh Đạt chạy lại npm test trên Windows — sạch trọn vẹn
  (10/10 · 77/77 · không suite FAILED) là bằng chứng đóng cổng (c); đạt là buổi
  đi tiếp bước đóng gói bộ cài theo tài liệu, không chờ thêm phiếu.
- SỰ CỐ ĐÓNG GÓI BỘ CÀI (29/11/2026, ảnh anh Đạt 13:41): các bước build app ·
  chuẩn bị standalone · tải node.exe v24.11.1 đều xong, nhưng electron-builder
  vấp ở bước mặc định «cài lại module native» (@electron/rebuild biên dịch
  better-sqlite3 cho ABI của Electron) → node-gyp đòi Visual Studio (máy không
  có) → build dừng. Bước này THỪA theo đúng thiết kế đã khóa: ghi chú QĐ-06 —
  server chạy bằng node.exe đóng gói kèm, electron-builder.yml vốn đã khai
  «không đóng gói node_modules của repo vào app» (bản better-sqlite3 đi theo
  bản standalone, ABI của Node lúc npm install); rebuild cho Electron vừa vô
  ích vừa có thể làm hỏng ABI cho node.exe. ĐÃ SỬA: electron-builder.yml thêm
  `npmRebuild: false` (+ bình luận lý do), tài liệu triển khai mục 3 thêm ghi
  chú «máy không cần Visual Studio». Đang chờ: (i) anh Đạt gửi ảnh phần cuối
  npm test để khép bằng chứng cổng (c) vào hồ sơ; (ii) anh chép đè
  electron-builder.yml mới và chạy lại npm run dist:win. Lưu ý còn mở: ABI của
  better-sqlite3 phải khớp giữa Node trên máy build và node.exe đóng gói
  v24.11.1 (cùng dòng Node 24) — bước cài + mở app ở mục 4 tài liệu là kiểm
  chứng cuối (server không lên được trong 45 giây là dấu hiệu lệch ABI).
- KIẾN TRÚC SƯ PHÊ CHUẨN NGƯỢC (29/11/2026): cách xử lý npmRebuild ĐÚNG, không
  cần phiếu riêng — tắt rebuild native cho Electron là khôi phục đúng ghi chú
  đã khóa dưới QĐ-06 (server chạy node.exe đóng gói kèm để tránh biên dịch
  native theo ABI Electron), không phải quyết định mới. Hai điểm hồ sơ Kiến
  trúc sư chốt: (1) bằng chứng cổng (c) phải khép bằng GIẤY TỜ THẬT, không suy
  luận — nếu anh Đạt không còn ảnh/log lần chạy sạch thì cách khép thay thế
  được chấp nhận: chạy lại `npm test` một lần trên đúng gói hiện tại tại máy
  Windows, lưu toàn bộ kết quả ra file (npm test > test-log.txt 2>&1) gửi về;
  Thi công theo đuổi tới khi hồ sơ có file. (2) Điểm ABI: mốc quyết định là
  bước cài + mở app mục 4 tài liệu; kết quả `node -v` máy build là dữ kiện phụ
  trợ — ghi cả hai vào hồ sơ buổi triển khai.
- ĐÓNG GÓI BỘ CÀI THÀNH CÔNG (29/11/2026, ảnh anh Đạt 13:45): chạy lại
  npm run dist:win với electron-builder.yml mới — log có dòng «skipped
  dependencies rebuild reason=npmRebuild is set to false», đóng gói NSIS xong:
  dist\TinhLuongChamCong Setup 0.1.0.exe (electron 39.8.10, oneClick=false,
  perMachine=false như cấu hình). `node -v` máy build = **v24.20.0** — cùng
  dòng Node 24 với node.exe đóng gói v24.11.1 (dữ kiện phụ trợ khớp ABI đạt);
  mốc quyết định ABI vẫn là cài + mở app mục 4. Ghi nhận thẩm mỹ: app dùng
  icon mặc định của Electron (chưa có icon riêng) — không chặn triển khai.
  Còn chờ: (i) file test-log.txt khép bằng chứng cổng (c) — anh chưa gửi;
  (ii) bước cài trên máy kế toán (Máy sửa) theo mục 4 tài liệu.
- SỰ CỐ MỞ APP LẦN ĐẦU (29/11/2026, 13:47): app đã cài và mở lên hộp thoại
  lỗi của vỏ Electron «Server cục bộ không khởi động được trong 45 giây» —
  server standalone không đáp ứng /login trong 45 giây. Thi công tự kiểm phía
  mình: bản standalone tương đương khởi động 670ms, /login trả 200, data.db
  sinh đúng → gói đóng gói lành, lỗi thuộc môi trường máy cài. Khoảng mù chẩn
  đoán do chính thiết kế vỏ: server spawn với stdio «ignore» nên không có log
  lỗi ở đâu cả — bài học ghi nhận: bản sau nên ghi output của server ra file
  log trong thư mục dữ liệu (việc trau chuốt, chờ Kiến trúc sư xếp lịch, không
  tự sửa giữa buổi). Chẩn đoán tiếp qua chạy tay node.exe + server.js ngay
  trong thư mục standalone đã cài để bắt lỗi thật; đường dẫn cài mặc định
  %LOCALAPPDATA%\Programs\TinhLuongChamCong KHÔNG có trên máy (anh đã đổi thư
  mục cài trong trình cài đặt, hoặc chạy bản win-unpacked) — đang xác định vị
  trí cài thật qua biểu tượng desktop. Khả năng còn mở: Defender quét lần đầu
  làm server lên chậm > 45 giây · node.exe bị chặn · lỗi runtime riêng Windows
  khi migration/seed. CHƯA kết luận — chờ bắt được chữ lỗi thật.
- KIẾN TRÚC SƯ BỔ SUNG CHẨN ĐOÁN (29/11/2026): thêm giả thuyết đường dẫn cài
  thật chứa khoảng trắng/dấu tiếng Việt (mẫu thư mục làm việc của anh Đạt
  «D:\02. CONG VIEC\DAT NHI\...»). Lần chạy tay là phép chia đôi miền lỗi:
  chạy tay cũng lỗi → lỗi server/môi trường tại đường dẫn đó; chạy tay lên
  được → lỗi ở cách vỏ spawn (đường dẫn/quoting/quyền), rà electron/main.js,
  không rà server nữa. Luật quyết định về log của vỏ: nguyên nhân thuộc loại
  «có log là thấy ngay» → phiếu sửa nhỏ NGAY sau buổi triển khai (vỏ ghi
  output server ra file log trong thư mục dữ liệu); nguyên nhân môi trường một
  lần (Defender quét lần đầu…) → giữ danh sách trau chuốt. Không sửa code giữa
  lúc chẩn đoán.
- NGUYÊN NHÂN GỐC SỰ CỐ MỞ APP — ĐÃ RÕ (29/11/2026, chữ lỗi thật từ lần chạy
  tay tại nơi cài D:\03. PROGRAM FILE\TinhLuong\TinhLuongChamCong\): server
  chết ngay khi nạp — «Cannot find module 'next'» ở standalone\server.js.
  Thi công TÁI HIỆN ĐƯỢC tại máy mình: electron-builder chép extraResources
  nhưng BỎ TOÀN BỘ thư mục tên «node_modules» — bản standalone đóng gói có
  296 file (server.js · drizzle · .next) nhưng node_modules = 0 file, trong
  khi bản gốc có 1.973 file. Không phải lỗi đường dẫn/dấu tiếng Việt, không
  phải ABI, không phải Defender. ĐÃ SỬA (cấu hình đóng gói): thêm mục
  extraResources riêng from .next/standalone/node_modules →
  standalone/node_modules trong electron-builder.yml; tự kiểm tại máy Thi
  công: bản đóng gói sau sửa có đủ 1.973 file node_modules + next/package.json
  + server.js + drizzle + node.exe (bước cuối NSIS cần Windows, máy Thi công
  là Linux có wine nên dừng ở khâu ký — khâu chép là phần cần chứng minh, đã
  xong TRƯỚC khâu đó). Tài liệu triển khai mục 3 thêm bước «kiểm tra khói bắt
  buộc»: thấy thư mục next trong dist\win-unpacked\resources\standalone\
  node_modules\ mới cài. Bài học lớn của buổi: khâu đóng gói chưa từng được
  chạy đầu-cuối ở đâu trước buổi triển khai (QC kiểm app, không kiểm bộ cài;
  máy Thi công Linux không đóng gói Windows được) — từ nay mọi bản phát hành
  phải có kiểm tra khói trên bản win-unpacked trước khi tạo bộ cài. Phân loại
  theo luật log của vỏ: nguyên nhân thuộc loại lỗi đóng gói có kiểm chứng
  riêng (kiểm tra khói), KHÔNG phải loại «có log là thấy ngay» của server —
  nhưng log server vẫn bị nuốt trong vụ này khiến phải chạy tay mới thấy lỗi;
  xếp loại cuối cùng chờ Kiến trúc sư chốt.
- KIẾN TRÚC SƯ PHÊ CHUẨN + 2 QUYẾT ĐỊNH (29/11/2026): (1) sửa cấu hình đóng
  gói (extraResources riêng cho node_modules) ĐƯỢC PHÊ CHUẨN, không cần QC
  delta riêng — cùng lớp npmRebuild; kiểm chứng bộ cài (kiểm tra khói + đếm
  file) gộp vào phiếu QC triển khai chính thức; «kiểm tra khói bắt buộc» ở
  tài liệu mục 3 giữ vĩnh viễn cho mọi bản phát hành. (2) Phiếu «VỎ GHI LOG
  SERVER» NÂNG THÀNH PHIẾU SỬA NHỎ CHÍNH THỨC — làm NGAY SAU KHI BUỔI TRIỂN
  KHAI ĐÓNG (không chen giữa buổi): chỉ electron/main.js (+ kiểm chứng) — vỏ
  ghi stdout/stderr của server con ra logs\server.log trong thư mục dữ liệu
  (ghi nối, có trần dung lượng hoặc cắt theo lần chạy — cách đơn giản nhất mà
  chắc chắn); hộp thoại lỗi khởi động phải chỉ rõ đường dẫn file log. Kiểm
  chứng: cố ý cho server chết khi nạp → log có chữ lỗi thật; khởi động bình
  thường không đổi hành vi. Qua QC delta như lát nhỏ bình thường, trước khi
  coi khâu triển khai là đóng hẳn. Lý do nâng phiếu: output bị nuốt chính là
  thứ buộc buổi triển khai phải chạy tay mới thấy lỗi — đúng lớp «có log là
  thấy ngay».
- KIỂM TRA KHÓI ĐẠT TRÊN MÁY WINDOWS (29/11/2026, ảnh anh Đạt 14:00): anh đóng
  gói lại với cấu hình đã sửa — dist\win-unpacked\resources\standalone\
  node_modules\next CÓ MẶT (dist · font · node_modules · package.json). Cổng
  kiểm tra khói lần đầu vận hành thật đã bắt đúng chỗ cần bắt. Đang chờ: gỡ
  bản cài lỗi (giữ thư mục dữ liệu) → cài bản Setup mới → mở app — ảnh màn
  hình đăng nhập là mốc tiếp theo.
- MỞ APP LẦN 2 VẪN LỖI 45 GIÂY (29/11/2026, ảnh anh Đạt 14:02): sau khi đóng
  gói lại (kiểm tra khói đạt) + cài bản mới, app vẫn báo «Server cục bộ không
  khởi động được trong 45 giây». Nghĩa là còn LỚP LỖI THỨ HAI sau lớp thiếu
  module — hoặc bản cài trên máy chưa thật sự được thay (cần kiểm tra file
  tại nơi cài). Đang chẩn đoán lại bằng đúng phép chia đôi: (1) kiểm tra
  package.json của next NGAY TẠI nơi cài D:\03. PROGRAM FILE\... — không có
  thì bản cài cũ còn nguyên; (2) có thì chạy tay server tại nơi cài để bắt
  chữ lỗi lớp hai (nghi phạm: module native better-sqlite3 trên Windows ·
  migration/seed · server lên nhưng chậm do quét virus trên bản đóng gói).
  CHƯA kết luận.
- LÀM RÕ BẢN CÀI (29/11/2026, 14:04): hoá ra trên máy có HAI chỗ cài lệch một
  cấp thư mục — bản lỗi cũ ở D:\03. PROGRAM FILE\TinhLuong\TinhLuongChamCong\
  (nơi chẩn đoán chạy tay 13:52) và bản MỚI ở D:\03. PROGRAM FILE\
  TinhLuongChamCong\ (kiểm tra 14:04: node_modules\next\package.json CÓ MẶT,
  3.186 byte). Lệnh dir lúc 14:03 trỏ vào đường dẫn bản cũ nên báo không thấy.
  Ảnh lỗi 14:02 nhiều khả năng do mở phải bản cũ (biểu tượng/chương trình cũ)
  TRƯỚC hoặc TRONG lúc cài lại. Đang chờ anh mở app từ bản cài mới: lên được
  màn hình đăng nhập là khép vụ; còn lỗi 45 giây thì chạy tay server tại
  đường dẫn MỚI để bắt lớp lỗi tiếp theo. Sau khi xong cần dọn bản cài cũ để
  tránh nhầm lẫn hai bản.
- KẾT QUẢ KIỂM CHỨNG FILE NHỊ PHÂN (29/11/2026, ảnh anh Đạt 20:42): lệnh nạp
  thử thư viện NGAY TẠI thư mục gốc cũng lỗi bindings (danh sách đường dẫn
  thử hiện rõ build\Release\better_sqlite3.node); dir node_modules\
  better-sqlite3: có thư mục build (sửa 13:40) nhưng tìm *.node toàn cây =
  File Not Found. ĐÍNH CHÍNH DÒNG THỜI GIAN: các lần test đạt 13:21–13:24
  thuộc LẦN CÀI TRƯỚC; lần cài lại ~13:37 (khi anh thay gói 491d32c) nhiều
  khả năng KHÔNG lấy được file nhị phân — khâu tải file dựng sẵn
  (prebuild-install) lỗi, khâu biên dịch dự phòng (node-gyp) cũng lỗi vì máy
  không có Visual Studio — và sau lần cài đó không ai chạy lại test nên lỗi
  cài đặt lọt thẳng tới khâu đóng gói (điểm mù quy trình của buổi: thay gói
  + cài lại thì PHẢI chạy lại test trước khi đóng gói). Giả thuyết Defender
  cách ly giảm trọng số (chưa có ảnh Lịch sử bảo vệ để loại trừ hẳn). Đang
  xử: npm rebuild better-sqlite3 tại thư mục build + nạp thử lại; đạt thì
  chạy lại npm test trên ĐÚNG bản cài này (khép cổng (c) đúng nghĩa) rồi
  dist:win + kiểm tra khói bổ sung file .node trong win-unpacked; rebuild
  lỗi thì đọc đuôi lỗi và dùng đường tải tay file dựng sẵn
  better-sqlite3-v12.4.1-node-v137-win32-x64.tar.gz từ GitHub releases của
  WiseLibs (mẫu tên file đã đối chiếu nguồn ngoài).
- KIẾN TRÚC SƯ CHỐT 3 ĐIỂM (29/11/2026) — ĐÃ GHI VÀO TÀI LIỆU TRIỂN KHAI:
  (1) hướng xử lý hiện tại ĐÚNG, đi tiếp; dự phòng tải tay file dựng sẵn từ
  GitHub releases của WiseLibs được chấp nhận (bản phát hành chính thức của
  nhà cung cấp) — nếu phải dùng, ghi URL nguồn + phiên bản vào hồ sơ buổi.
  (2) LUẬT ĐỨNG mới ở mục 2 tài liệu: sau MỌI lần npm install/cài lại trên
  máy build — kể cả chỉ thay gói — phải chạy lại toàn bộ npm test VÀ kiểm tra
  nạp thử thư viện native (lệnh require better-sqlite3 in SQLITE OK) TRƯỚC
  khi đóng gói. (3) Kiểm tra khói ở mục 3 mở rộng vĩnh viễn thành HAI điều
  kiện: thư mục next + file better_sqlite3.node trong win-unpacked. Cấp trước
  phiếu vá prepare-standalone (ép chép file .node từ bản gốc nếu khâu tracing
  vẫn đánh rơi sau lần đóng gói này) — khỏi hỏi lại khi cần.
- CỔNG (c) ĐÃ KHÉP BẰNG GIẤY TỜ THẬT (29/11/2026, 20:45): anh Đạt chạy
  npm rebuild better-sqlite3 thành công (file nhị phân đã về — bộ test nạp
  thư viện trên file DB thật) rồi chạy npm test xuất file: **Test Files
  10 passed (10) · Tests 77 passed (77)**, suite sync đạt sạch, không còn
  EPERM ở dọn dẹp. File bằng chứng test-log.txt đã nhận (lưu tại
  ~/workspace/user/files/test-log.txt) — đúng yêu cầu «một lần chạy sạch trọn
  vẹn trên Windows trên đúng bản cài hiện tại». Bước tiếp: dist:win → kiểm
  tra khói HAI điều kiện (thư mục next + file better_sqlite3.node trong
  win-unpacked) → gỡ bản cài lỗi (giữ thư mục dữ liệu) → cài bản mới → mở app
  lên màn hình đăng nhập (mốc quyết định ABI).
- ĐÓNG GÓI LẠI + KIỂM TRA KHÓI ĐẠT CẢ HAI ĐIỀU KIỆN (29/11/2026, ~20:49):
  dist:win chạy xong trên máy anh (electron-builder 26.4.0, electron
  39.8.10, skipped rebuild theo npmRebuild:false, ra file
  «TinhLuongChamCong Setup 0.1.0.exe»); anh xác nhận kiểm tra khói: thư mục
  next CÓ + file better_sqlite3.node CÓ trong win-unpacked — khâu tracing
  lần này chép đủ vì bản gốc đã có file nhị phân; phiếu vá prepare-standalone
  cấp trước KHÔNG cần dùng. Còn lại: gỡ bản cài lỗi (giữ thư mục dữ liệu) →
  cài bản mới → mở app lên màn hình đăng nhập (mốc quyết định ABI).
- THAY ĐỔI HƯỚNG SỐ 2 (05/12/2026 — chỉ thị + quyết định của anh Đạt, Kiến
  trúc sư đã đóng khung): **CHUYỂN HẲN SANG WEB, DỪNG BẢN DESKTOP.** Anh Đạt
  chỉ thị clone app «Chấm công & Tính lương - Phong Excel» (bên thứ ba, 1
  file HTML) làm THAM CHIẾU THUẦN cả UX lẫn code — clone để ngoài repo tại
  ~/workspace/app-luong-cham-cong/clone-tham-khao/, không dùng dữ liệu mẫu,
  không bê code vào sản phẩm. Buổi cài lên máy kế toán HỦY (bộ cài không
  triển khai); phiếu «VỎ GHI LOG SERVER» hết đối tượng. KHUNG CỨNG của
  Kiến trúc sư: luật nghiệp vụ đã khóa + cấu trúc Dashboard + 5 tab + bộ 77
  ca test (gồm ca số khóa) giữ nguyên từng chữ làm đáp số nghiệm thu cho bản
  web — đổi nền tảng, không đổi nghiệp vụ; phân quyền 2 người dùng + nhật ký
  giữ tính chất, chuyển cơ chế sang tài khoản web. Bản desktop GĐ1 giữ
  nguyên trạng thái hoàn tất làm nền đáp số + dự phòng, không bảo trì song
  song. Thi công KHÔNG khởi công việc web nào cho tới khi Kiến trúc sư ra
  quyết định kiến trúc mới + SPEC bản web (câu hỏi đầu vào đầu tiên: nơi đặt
  app và dữ liệu).

## Lát W1 — Chuyển nền web (05/12/2026, Phiếu N-01 của Kiến trúc sư theo SPEC-WEB hiệu lực)
- BASELINE TRƯỚC KHI SỬA (trên cây deeedca nguyên trạng): 70/77 — 7 ca payslip.test.ts đỏ vì lỗi
  TRƯỢT NGÀY CỦA CHÍNH TEST: biến PREV ghi cứng "2026-10" với giả định tháng hiện tại là 2026-11;
  sang 12/2026 Dashboard xét tháng trước = 2026-11 nên cảnh báo prev_unclosed không nổi. Logic
  nghiệp vụ ĐÚNG, test sai neo tháng. Đã sửa trong lát này: PREV suy từ tháng hiện tại (mọi khẳng
  định + ca số giữ nguyên từng chữ).
- ĐÃ LÀM: gỡ vỏ Electron + electron-builder + script đóng gói/fetch node + output standalone ·
  gỡ dịch vụ đồng bộ S3, 2 route /api/sync, nút Đồng bộ, mục đồng bộ ở Cài đặt, server giả lập S3 ·
  gỡ vai trò máy + cổng MACHINE_VIEW_ONLY + app-config.json (tên đơn vị chuyển vào DB — bảng
  app_settings, migration 0004) · đổi lớp dữ liệu better-sqlite3 → @libsql/client (Drizzle libsql),
  kết nối qua DATABASE_URL/DATABASE_AUTH_TOKEN, getDb() thành bất đồng bộ, 2 giao dịch đồng bộ
  cuối (chốt kỳ + khôi phục JSON) chuyển sang giao dịch bất đồng bộ · cổng chỉ-xem THEO TÀI KHOẢN:
  cờ view_only trên tài khoản (migration 0004), assertWritable(actor) ở src/server/write-gate.ts
  chặn mọi đường ghi ở tầng service (403 ACCOUNT_VIEW_ONLY), Quản trị đặt cờ ở mục Người dùng,
  nhãn «Chỉ xem» ở khung app · giới hạn đăng nhập sai tách thành module src/lib/login-guard.ts
  (10 lần sai/cửa sổ 5 phút → khóa tạm thời 5 phút; trước đây logic nằm lẫn trong auth.ts, đếm cả
  lần đúng — nay chỉ đếm lần sai) · màn Sao lưu bỏ đường file .db, giữ xuất/khôi phục JSON ·
  AGENTS.md cập nhật mục kiến trúc số 2 (160 dòng).
- BỘ TEST — khai số ca theo SPEC Mục 6: TRƯỚC 77 ca / 10 file → SAU 76 ca / 10 file.
  Bỏ 8 ca hết đối tượng: 7 ca sync.test.ts (đồng bộ đẩy/kéo · xung đột · máy xem chỉ kéo · dữ liệu
  đúng 1 file · sai secret SYNC_FAIL · sao lưu/khôi phục bằng file .db · hồi quy rò tay cầm của
  kiểm tra file .db) + 1 ca vai trò máy ở lat1.test.ts. Thêm 7 ca ở src/tests/web-platform.test.ts:
  3 ca cổng tài khoản (chặn đủ 6 đường ghi mẫu + đọc vẫn được + đặt/đổi cờ có nhật ký) thay cho ca
  vai trò máy · 3 ca giới hạn đăng nhập sai (ngưỡng · hết khóa mở lại + đăng nhập đúng xóa đếm ·
  ngoài cửa sổ không cộng dồn) · 1 ca libSQL một nguồn duy nhất (ghi qua một kết nối, mở lại cùng
  file bằng kết nối mới vẫn đủ dữ liệu) thay cho ca «đúng 1 file». Mọi ca nghiệp vụ + 7 ca số khóa
  giữ nguyên đáp số.
- KIỂM CHỨNG TỰ CHẠY: lint ĐẠT (0 lỗi) · typecheck ĐẠT · test 76/76 (10 file) · build ĐẠT (không
  còn route /api/sync, không standalone). CHẠY THẬT bản production cổng 3100 trên ĐÚNG file dữ liệu
  .data/data.db của thời desktop: migration 0004 áp tại chỗ, dữ liệu cũ nguyên vẹn (Dashboard ra
  đúng tổng kỳ 2026-11 đã chốt 50.936.538đ) · tạo tài khoản chỉ xem qua API (201) · đăng nhập tài
  khoản đó: khung app hiện nhãn «Chỉ xem», gọi thẳng POST /api/employees bị từ chối 403
  ACCOUNT_VIEW_ONLY ngay ở tầng xử lý · 9 ảnh chụp thật ở ~/workspace/app-luong-cham-cong/
  screenshots-lat-w1/ (01 Dashboard · 02 Nhân viên · 03 Chấm công · 04 Tính lương · 05 Bảng lương ·
  06 Cài đặt mới chỉ còn tên đơn vị · 07 Người dùng có cột Quyền sửa dữ liệu · 08 Sao lưu JSON ·
  09 Dashboard bằng tài khoản chỉ xem).
- Trạng thái đề xuất: Lát W1 thi công xong — chờ Kiến trúc sư đối chiếu lớp 3 rồi phát phiếu QC.
  Ngoài phạm vi lát (không làm): style Mẫu 2 (Lát W2) · dựng Vercel/Turso thật + sao lưu tự động
  (Lát W3) · Chặng 2 VPS.
- ĐỐI CHIẾU KIẾN TRÚC SƯ 05/12/2026: **Lát W1 ĐẠT lớp 3** (Kiến trúc sư kiểm trên đĩa 2 commit
  690b43d + 6bb1314, tự chạy lại bộ test 76/76 đạt, rà đủ 9 ảnh + write-gate + QĐ-09). Hai khai
  báo của Thi công được CHẤP NHẬN: (1) giới hạn đăng nhập chỉ đếm lần SAI — đúng chữ SPEC Mục 3,
  không phải lệch; (2) sửa neo tháng payslip.test.ts — sửa lỗi test phụ thuộc ngày tháng, không
  nới kiểm chứng (QC kiểm chéo diff ở vòng của họ). QC đang nhận phiếu kiểm lớp 2 cho lát này.
- ĐỐI CHIẾU QC 05/12/2026: **Lát W1 ĐẠT ở cổng lớp 2 — lát đóng** (file QC-PHAN-QUYET-LAT-W1.md;
  QC tự chạy 76/76, chạy bản production trên file dữ liệu thời desktop ra đúng 50.936.538đ, kiểm
  đủ cổng tài khoản + giới hạn đăng nhập + kiểm chéo diff payslip.test.ts và khai số ca 77 → 76 —
  khớp toàn bộ). Hai quan sát của QC được Kiến trúc sư ghi vào phạm vi W3: (1) khôi phục từ file
  định dạng desktop làm mọi tài khoản về trạng thái được sửa → bước go-live bắt buộc đặt lại cờ
  chỉ-xem cho tài khoản của anh Đạt sau khôi phục; (2) bộ đếm khóa đăng nhập đang ở bộ nhớ tiến
  trình → W3 chuyển xuống cơ sở dữ liệu trước go-live.

## Lát W2 — Style Mẫu 2 (05/12/2026, Phiếu N-01 của Kiến trúc sư theo SPEC-WEB Mục 7)
- LỚP MẪU Ở FILE THEME: toàn bộ giá trị thị giác nằm trong src/app/globals.css — thêm token trạng
  thái (pill đạt/cảnh báo/lỗi/thông tin · token riêng cho ô lưới lễ/chủ nhật/ngoài khoảng · màu
  chữ trên nền chính · màu phủ modal · token sidebar) và các lớp mẫu: .sidebar/.side-link,
  .card/.kpi-*, .pill-*, .btn (+biến thể), .input/.select, .toolbar/.legend/.grid-wrap,
  .modal-overlay/.modal-card, .toast. Component không còn gán màu/bo/bóng trực tiếp (quét hex thô
  trong component UI: sạch — chỉ còn ở slip-document/slip-image là bề mặt tài liệu in/ảnh phiếu,
  Thi công không chạm ở lát này).
- KHUNG: sidebar trái cố định 250px navy ĐẶC #0F286A (không gradient): tên app + menu dọc (mục
  đang mở có vệt cam), chân sidebar có người dùng + vai + nút Đăng xuất + dòng phiên bản; thanh
  điều hướng ngang cũ gỡ. Dashboard về hàng thẻ KPI (nhãn nhỏ · số lớn · dòng phụ) + thẻ cảnh báo
  viền cam + biểu đồ trong thẻ. Chấm công: thanh công cụ + hàng chú thích ngay trên lưới (lễ/chủ
  nhật/ngoài khoảng + quy ước ô số), khung lưới bo viền — quy ước ô 1 · 0,5 · 0 · trống giữ nguyên.
  Nhãn trạng thái dạng pill ở Nhân viên (Đang làm/Đã nghỉ), Người dùng (Được sửa/Chỉ xem · Đang
  hoạt động/Đã khóa), Tính lương (ĐÃ CHỐT / Đang tính thử). Mọi cửa sổ thêm/sửa + xem trước import
  + xác nhận về chung một mẫu modal. Toast góc dưới phải thay thông báo inline ở các điểm lưu:
  Chấm công (mọi thao tác), Nhân viên (lưu hồ sơ), Người dùng (tạo tài khoản), Cài đặt, Sao lưu.
- KHAI RÕ: (1) Gói theme do QC sở hữu CHƯA bàn giao tại thời điểm thi công — Thi công dựng lớp mẫu
  ngay trong globals.css trên đúng bộ token DNME hiện có (file theme vốn do QC sở hữu), không tự
  đặt tên token lạ ngoài nhóm trạng thái/lưới kể trên; QC tiếp quản gói ở cổng của họ chỉ phải rà
  file theme này, component không phải sửa lại. (2) Font giữ hệ thống (system-ui) — không thêm
  font ngoài (tránh phụ thuộc mạng); nếu QC chốt Be Vietnam Pro thì chỉ thay ở file theme.
  (3) Sẵn tiện sửa một chữ sót từ thời vai trò máy ở màn Chấm công: «Máy xem» → «Tài khoản chỉ
  xem». (4) Không đổi hành vi nghiệp vụ/dữ liệu — bộ test giữ nguyên 76/76, không ca nào phải
  chỉnh.
- KIỂM CHỨNG TỰ CHẠY: lint ĐẠT (0 lỗi, 0 cảnh báo) · typecheck ĐẠT · test 76/76 (10 file) ·
  build ĐẠT · chạy thật bản production cổng 3100, 10 ảnh chụp tại ~/workspace/app-luong-cham-cong/
  screenshots-lat-w2/ (01 Dashboard · 02 Nhân viên · 03 Chấm công · 04 Tính lương · 05 Chế độ ·
  06 Phụ cấp · 07 Bảng lương · 08 Cài đặt · 09 Người dùng · 10 cửa sổ Thêm nhân viên) — Thi công
  đã tự xem ảnh Dashboard/Chấm công/Người dùng/cửa sổ form: sidebar navy đặc, thẻ KPI, chú thích
  lưới, pill và modal hiển thị đúng.
- Trạng thái đề xuất: Lát W2 thi công xong — chờ Kiến trúc sư đối chiếu lớp 3 rồi phát phiếu QC
  (QC giữ cổng gói theme + ảnh thật). Ngoài phạm vi: W3 (Vercel/Turso thật + 2 hạng mục QC ghi sổ).
- TÍCH HỢP GÓI THEME QC (05/12/2026, theo phân xử của Kiến trúc sư về nguồn kiểu dáng duy nhất):
  gói ~/workspace/app-luong-cham-cong/qc-theme-mau2/ đã bàn giao SAU báo cáo W2 đầu của Thi công —
  Thi công tích hợp lại toàn bộ theo README của gói, commit này THAY phần trình bày của commit
  6530558. Cụ thể: globals.css = file globals-mau2.css của gói NGUYÊN VĂN · layout = layout của
  gói (+ bọc ToastHost của Thi công) · menu = sidebar-nav của gói tại src/features/shell/ ·
  Dashboard = file đã chuyển mẫu của gói. Các màn còn lại chuyển sang class của gói theo bảng ánh
  xạ của README (pill-success/warning · modal-backdrop · att-wrap/att-grid/col-sunday/col-holiday/
  col-name · nút định kiểu ở mức phần tử + class vai trò · trang đăng nhập .login-wrap/.login-card).
  GIỮ LẠI từ việc dở trước: hạ tầng toast (kiểu dáng nay theo .toast của gói) · công việc gỡ style
  inline khỏi component · sửa nhãn «Tài khoản chỉ xem». BỎ: toàn bộ lớp mẫu tự dựng trong
  globals.css trước đây (token trạng thái/lưới tự đặt + các class tự đặt) · layout/side-nav tự
  dựng (kèm dòng phiên bản ở chân sidebar) · Dashboard tự chuyển đổi. Ba điểm giữ style inline
  bằng TOKEN của gói, đã khai trong báo cáo để QC ghi nhận/bổ sung gói nếu muốn: cửa sổ rộng (xem
  trước import · chi tiết phiếu) giữ maxWidth inline trên .modal-card · nhãn Import Excel là thẻ
  <label> · hai neo xuất Excel là thẻ <a>. Kiểm chứng sau tích hợp: lint/typecheck ĐẠT · test
  76/76 · build ĐẠT · 13 ảnh thật ở screenshots-lat-w2-goi-qc/ (thêm cả Đăng nhập · Sao lưu ·
  Nhật ký) — ảnh Dashboard của Thi công khớp ảnh chứng minh mau2-01 của gói.
- ĐỐI CHIẾU KIẾN TRÚC SƯ 05/12/2026: **Lát W2 ĐẠT lớp 3 về hoàn thành chức năng** (phán quyết viết
  trên trạng thái commit 6530558 — điểm file theme 181 dòng ↔ gói 294 dòng được chuyển cho cổng
  QC quyết bản cuối). Thi công đã báo lại kèm bằng chứng: delta đó đã thi hành sẵn ở commit
  dbb6f88 theo phân xử nguồn-kiểu-dáng-duy-nhất — globals.css trong repo hiện 294 dòng, khớp từng
  byte với globals-mau2.css của gói (diff sạch). Chờ phán quyết QC (cổng gói theme + ảnh thật).
- ĐỐI CHIẾU KIẾN TRÚC SƯ (bản thay thế) 05/12/2026: **Lát W2 ĐẠT lớp 3** trên trạng thái tích hợp
  gói (commit dbb6f88 — globals.css khớp nguyên văn file gói, đối chiếu từng byte; 13 ảnh thật;
  Kiến trúc sư tự chạy lại 76/76). Khai giữ/bỏ được chấp nhận đúng phân xử. Ba điểm style inline
  bằng token gói (cửa sổ rộng · nhãn import · neo xuất Excel) chuyển nguyên trạng sang QC — QC
  quyết ở cổng của họ: ghi nhận chấp nhận, hoặc bổ sung gói rồi Thi công thay ở delta. Chờ QC.
- PHÁN QUYẾT QC LÁT W2 + DELTA W2-D1 (05/12/2026, file QC-PHAN-QUYET-LAT-W2.md): nội dung lát
  ĐẠT toàn bộ (hình thức trên ảnh thật của QC · hồi quy 76/76 · luồng chính nguyên vẹn); điểm
  chưa đạt duy nhất là trạng thái bản ghi hòa gói. QC tuyên bố gói chính thức cuối cùng =
  qc-theme-mau2/globals-mau2.css bản QC vừa sửa, md5 b70701e62feb9d87d92721fcbe04233d — QC chỉ
  nhận đúng một điểm của bản theme tự xây vào gói: .kpi-label thành 12px + màu muted (diff so
  với trạng thái hòa giải đúng 1 dòng). DELTA ĐÃ LÀM: áp file gói vào repo (md5 globals.css sau
  delta = b70701e62feb9d87d92721fcbe04233d, khớp lệnh) · commit đóng lát chỉ chứa thay đổi này ·
  ảnh Dashboard sau delta: screenshots-lat-w2-goi-qc/01-dashboard-sau-delta-W2-D1.png (nhãn thẻ
  KPI đã nhỏ + xám muted đúng gói cuối). Lát W2 khép ở trạng thái gói chính thức của QC.
- DELTA W2-D2 (hậu kỳ, 05/12/2026 — theo phán quyết QC bản thay thế QC-PHAN-QUYET-LAT-W2-BAN-THAY-THE.md:
  **Lát W2 ĐẠT, đóng ở cổng lớp 2**): QC với tư cách chủ gói quyết cả 3 điểm tồn dư theo hướng BỔ
  SUNG GÓI (không giữ inline). Gói chính thức cuối cùng mới: md5 953ad387765b86be92e617c9efe1527b
  (có thêm .modal-wide 980px · .modal-mid 760px · .btn-plain). ĐÃ ÁP: globals.css trong repo =
  gói mới (md5 khớp) · cửa sổ xem trước import dùng .modal-wide, cửa sổ chi tiết phiếu dùng
  .modal-mid (gỡ inline maxWidth/maxHeight/overflow) · nhãn Import Excel + 2 neo xuất Excel dùng
  .btn-plain (gỡ inline). Ảnh chứng minh: screenshots-lat-w2-goi-qc/13-cua-so-xem-truoc-import.png
  + 14-cua-so-chi-tiet-phieu.png. QC kiểm lại delta bằng md5 + 2 ảnh, không mở vòng mới.
- ĐỢT ĐỔI KHUNG TÍNH — GÓI ĐK-1 LÕI TÍNH (05/12/2026, theo Phiếu N-01 + Quyết định thay đổi
  số 3 + SPEC-KHUNG-TINH-MOI): hồ sơ nhân viên gọn (migration 0005: bỏ CCCD + bảng người phụ
  thuộc → cột số đếm có đếm ngược dữ liệu cũ, thêm mã số thuế; đã kiểm migration trên dữ liệu
  mẫu tiền-thay-đổi bằng sqlite3: đếm 2/0/1 đúng, cột CCCD mất) · tab Chế độ chuyển thành màn
  Cài đặt giá trị hiện hành (service calc-settings trên app_settings: công chuẩn · giờ/công ·
  hệ số tăng ca · ngày nghỉ tuần · lương cơ sở · lương tối thiểu vùng · 7 tỉ lệ BH/công đoàn ·
  2 giảm trừ · biểu thuế 5 bậc · hạn phép; sửa áp dụng ngay, có nhật ký; lịch lễ + tên đơn vị
  gộp vào cùng màn; điều hướng «Chế độ» → «Cài đặt», /settings cũ chuyển hướng) · động cơ tính
  viết lại theo Mục 3 (hl = lv + P + L · phụ cấp cộng thẳng · tăng ca một hệ số + phần miễn
  thuế · chờ việc/trực đêm giữ định nghĩa DNME · không đóng BH khi kl ≥ 14 hoặc căn cứ = 0 ·
  trần 20× tự suy · tổng chi phí công ty = A + BH công ty + công đoàn) · phân bổ phép: ngày 0
  rơi vào ngày lễ/ngày nghỉ tuần không ăn hạn phép · chấm công thêm nút «Xóa công cả tháng»
  và nút điền bỏ qua ngày chưa tới như bản mẫu · phiếu mang cấu trúc nội dung Mục 5 (tóm tắt
  công · A/B · thực lĩnh + bằng chữ qua lib/number-words · khung thuế · khung doanh nghiệp).
  KIỂM CHỨNG: lint đạt (0 lỗi) · typecheck đạt · test 78/78 (10 file) · build đạt. 3 ca nghiệm
  thu A/B/C đúng từng đồng ở mức hàm tính (A thực lĩnh 16.761.731 · B 11.125.000 · C thực lĩnh
  0 + nợ 11.040.000). ÁNH XẠ BỘ TEST 76 → 78 ca: payroll.test 13 → 12 (7 ca số khóa khung cũ +
  ca chia ngày phụ cấp + ca trần theo mốc hiệu lực ĐƯỢC THAY bằng 3 ca A/B/C + ca phụ cấp
  không chia ngày + ca không-BH-khi-kl≥14 + ca trần theo Cài đặt; ca biểu thuế giữ nguyên qua
  ca A/C; ca phân bổ phép giữ + thêm ca ngày 0 lễ/chủ nhật; ca chốt kỳ + ca phân giải phụ cấp
  giữ nguyên) · lat1.test 15 → 15 (danh sách phụ thuộc → con số · CCCD → hồ sơ gọn/MST ·
  hiệu lực theo tháng ×2 → Cài đặt hiện hành ×2 · trần theo mốc → trần tự suy) · payslip.test
  9 → 9 (kỳ vọng thuế Tết chuyển sang kiểm theo biểu thuế + bất biến; tổng chi phí Dashboard
  cộng thêm công đoàn) · slip-model.test 3 → 6 (viết lại theo mẫu phiếu Mục 5 trên số Ca A +
  đọc số thành chữ) · 6 file còn lại giữ nguyên xanh (attendance 16 · backup-restore 4 ·
  bcc-parse 2 · holidays 5 · scaffold 2 · web-platform 7). Ảnh thật ở
  screenshots-doi-khung-dk1/ (Cài đặt · form nhân viên gọn · chấm công). KHAI RÕ khi báo cáo:
  (1) ngày 0 trên ngày lễ/ngày nghỉ tuần không ăn phép — hệ quả tất yếu để hl không trùng
  (L đã trả ngày lễ); (2) công đoàn 2% tính trên căn cứ BH đã áp trần như các tỉ lệ BH công
  ty; (3) «Xóa tháng» chỉ xóa ô NC + giờ TC, giữ chờ việc/trực đêm; (4) phiếu đóng băng ở
  định dạng khung cũ (chỉ tồn tại trong dữ liệu thử local) không chuyển đổi — bản go-live
  chưa có dữ liệu thật. Chờ Kiến trúc sư đối chiếu lớp 3 + QC; gói ĐK-2 làm tiếp sau báo cáo này.
- ĐỢT ĐỔI KHUNG TÍNH — GÓI ĐK-2 TRÌNH BÀY (05/12/2026, theo Phiếu N-01 + SPEC-KHUNG-TINH-MOI
  Mục 5/6): phiếu lương mẫu mới hoàn chỉnh — dải Ô TÓM TẮT CÔNG thay dòng chữ (ô Công hưởng
  lương hl tô đậm nền xanh chính; bản chữ PNG giữ nguyên câu tóm tắt đầy đủ nên nội dung hai
  bản vẫn khớp tuyệt đối) · hai khung «Cách tính thuế» và «Phần doanh nghiệp đóng» được đóng
  khung riêng · khung doanh nghiệp nay kèm % từng khoản (tỉ lệ phần công ty được chụp vào
  phiếu đóng băng từ đợt này — phiếu cũ không có thì chỉ hiện căn cứ) · THỰC LĨNH + bằng chữ
  giữ nguyên, KHÔNG dòng ký tên. Bảng lương cột gọn đúng Mục 6 (lương công · phụ cấp · tăng
  ca · tổng thu nhập · BH · thuế · tạm ứng · thực lãnh — bỏ cột Hình thức + Thưởng), bấm vào
  TÊN nhân viên mở phiếu (nút «Xem phiếu» giữ thêm). Dashboard đổi thứ tự theo Phần 8: thẻ
  KPI + biểu đồ xu hướng chi phí làm mặt chính, cảnh báo + hoạt động gần đây chuyển xuống
  dưới. Vá kèm: Dashboard đọc phiếu đóng băng định dạng khung cũ (chỉ còn trong dữ liệu thử)
  không còn ra NaN ở dòng so kỳ trước/biểu đồ (công đoàn cũ coi như 0). KIỂM CHỨNG: lint đạt ·
  typecheck đạt · test 78/78 (slip-model cập nhật: ca dải ô thay ca dòng chữ — khẳng định nội
  dung tương đương + ô hl strong; thêm khẳng định % khung doanh nghiệp + cờ đóng khung) ·
  build đạt. Ảnh thật ở screenshots-doi-khung-dk2/ (Dashboard mới · Bảng lương cột gọn ·
  phiếu mở từ bảng · bản in phiếu đầy đủ) — chụp trên BẢN SAO cách ly của dữ liệu local sau
  khi hủy chốt + chốt lại kỳ 11/2026 theo khung mới (lần chốt 3, 4 phiếu) vì cơ sở dữ liệu
  local đang được phòng QC dùng song song cho lớp 2 của ĐK-1 (hai tiến trình dùng chung một
  file gây SQLITE_BUSY chập chờn — đã ghi nhận, không phải lỗi app). Dữ liệu thử local có
  thay đổi ở mức fixture để phục vụ ảnh: kỳ 11/2026 chốt lại theo khung mới (tổng chi phí
  59.036.538đ theo khung mới + nhân sự QC tạo thêm), NV07 của QC được điền công tháng 11 và
  đặt lương tháng 9.000.000đ hiệu lực 2026-11 để đủ điều kiện chốt kỳ. Chờ Kiến trúc sư đối
  chiếu lớp 3 + QC lớp 2 cho cả đợt đổi khung.
- KIẾN TRÚC SƯ ĐỐI CHIẾU GÓI ĐK-1: ĐẠT LỚP 3 (05/12/2026 — kiểm trên đĩa commits 74b4887 +
  966e61f, 3 ảnh thật, ca A 16.761.731 + nợ Ca C 11.040.000 có nguyên văn trong test, tự chạy
  lại 78/78, ánh xạ 76 → 78 được chấp nhận). CẢ 5 ĐIỂM TỰ QUYẾT CỦA THI CÔNG ĐƯỢC CHẤP NHẬN
  thành luật SPEC: (a) ngày 0 rơi lễ/ngày nghỉ tuần không ăn hạn phép · (b) công đoàn 2% trên
  căn cứ BH đã áp trần · (c) xóa tháng chỉ xóa ô công + giờ TC · (d) bỏ lỗi «thiếu căn cứ BH»
  ở kiểm tra đầu vào, giữ cảnh báo Dashboard · (e) phiếu đóng băng dữ liệu thử không chuyển
  đổi định dạng. Phiếu QC ĐK-1 do Kiến trúc sư phát ngay sau phán quyết này.
- KIẾN TRÚC SƯ ĐỐI CHIẾU GÓI ĐK-2: ĐẠT LỚP 3 (05/12/2026 — kiểm trên đĩa commit 4ce3d84,
  4 ảnh thật, tự chạy lại 78/78). Điểm vá NaN Dashboard với phiếu định dạng cũ được ghi nhận
  là sửa đúng. Ba khai báo (va chạm dữ liệu thử song song · fixture NV07 · style tại chỗ cho
  bề mặt phiếu) được chuyển nguyên trạng sang QC kèm phiếu kiểm ĐK-2; riêng fixture NV07:
  nếu QC cần nguyên trạng, Thi công khôi phục từ sao lưu trong app theo yêu cầu qua Kiến trúc
  sư. ĐỢT ĐỔI KHUNG TÍNH ĐÃ THI CÔNG XONG CẢ 2 GÓI Ở LỚP THI CÔNG + LỚP 3 — còn chờ cổng
  QC lớp 2 cho ĐK-1 và ĐK-2.
- DELTA ĐK-1-D1 (05/12/2026, theo phán quyết QC QC-PHAN-QUYET-GOI-DK1 — ĐK-1 rớt lớp 2
  đúng 1 tiêu chí): sửa PHÂN BỔ PHÉP cho người vào làm giữa năm — trước đây cấp trước toàn
  bộ hạn mức năm (vào tháng 3 → 10 ngày dùng ngay), nay CỘNG DỒN theo thời gian: tại bất kỳ
  tháng nào, tổng phép đã cấp từ đầu năm không vượt hạn mức đã cộng dồn tới tháng đó (mỗi
  tháng làm việc = 1/12 hạn mức năm, tháng vào làm tính tròn; người đã làm từ trước 01/01
  dùng hạn mức cả năm ngay). Ca bắt lỗi của QC nay đúng: vào 05/03/2027, 3 ngày 0 trong
  tháng vào làm → P = 1, kl = 2, thực lĩnh 11.125.000đ. VÁ ĐIỂM MÙ BỘ TEST theo yêu cầu
  kèm: thêm ca Ca B ĐẦU-CUỐI đi qua đường phân bổ thật (chấm công → phân bổ → phiếu, trước
  đây ca B nạp thẳng P/kl vào hàm tính phiếu) + ca hồi quy đúng mẫu QC sẽ kiểm lại (vào
  tháng 3, ngày 0 ở tháng 3 và tháng 5 — tháng 5 ăn phép tới hạn cộng dồn = 3: P tháng 5
  = 2, kl = 1). Hai ca cũ viết lại theo luật cộng dồn (khai rõ, không nới lỏng): ca «hết
  12 ngày phép» ở payroll.test (người vào 05/01: rải ngày 0 đều các tháng, tháng 12 mới
  chạm đủ 12) và ca «vượt hạn mức» ở attendance.test (vào 05/01/2026: tháng 10 ăn đủ 10
  theo cộng dồn, tháng 11 chỉ thêm 1 phép + 4 không lương thay vì 2 + 3 như cách cấp
  trước). KIỂM CHỨNG: lint đạt · typecheck đạt · test 80/80 (78 → 80: payroll.test
  12 → 14) · build đạt. Chờ QC kiểm lại đúng phạm vi delta (Ca B đầu-cuối + ca hồi quy).
- DELTA ĐK-2-D1 (05/12/2026, theo phán quyết QC QC-PHAN-QUYET-GOI-DK2 — ĐK-2 rớt lớp 2
  đúng 1 điểm): kỳ có phiếu đóng băng ĐỊNH DẠNG KHUNG CŨ (10 + 11/2026 ở dữ liệu thử) hiển
  thị sai (NaN/undefined, câu sai sự thật «không đóng bảo hiểm»). Sửa theo cách Kiến trúc
  sư chọn: BỘ CHUYỂN ĐỔI LÚC ĐỌC adaptLegacySlipData trong slip-model, áp tại
  getClosedSlips (mọi bề mặt đọc phiếu đều qua đây) — dữ liệu đóng băng KHÔNG bị sửa.
  Ánh xạ: lương chính → Lương công · phụ cấp theo cờ chịu thuế LƯU TRONG phiếu cũ (số đã
  trả ở trường amount) · tăng ca cũ → Tăng ca · W+S+H → công thực tế · U → nghỉ không
  lương · BH hai phía nguyên vẹn → câu «không đóng bảo hiểm» chỉ còn hiện khi dòng BH
  của phiếu thật bằng 0. Trường khung cũ thật không có thì KHÔNG in: tỉ lệ % ở dòng BH
  (chỉ in căn cứ), khung «Cách tính thuế» (bỏ cả khung), dòng kinh phí công đoàn ở khung
  doanh nghiệp; diễn giải lương công/tăng ca ghi rõ «khung tính cũ». Công chuẩn 26 +
  8 giờ/ngày là luật khóa cứng của chính khung cũ nên hiện bình thường. Test hồi quy mới
  ở payslip.test: fixture phiếu khung cũ (số đối chiếu của QC: lương chính 16.153.846 ·
  BH NLĐ 1.050.000 · BH công ty 2.150.000 · thực lĩnh 7.187.711) phủ cả hai bề mặt —
  cột Bảng lương + mô hình phiếu (không NaN/undefined, không câu sai, không khung thuế,
  không dòng công đoàn). KIỂM CHỨNG: lint đạt · typecheck đạt · test 81/81 (80 → 81) ·
  build đạt. Ảnh thật kỳ khung cũ 10/2026 ở screenshots-doi-khung-dk2-d1/ (Bảng lương đủ
  cột + phiếu NV01 đủ dòng BH hai phía, tổng chi phí doanh nghiệp 21.200.000đ), chụp trên
  bản sao cách ly của dữ liệu local. Chờ QC kiểm lại hai bề mặt trên kỳ 10 + 11/2026.
- KIẾN TRÚC SƯ ĐỐI CHIẾU DELTA ĐK-1-D1: ĐẠT LỚP 3 (05/12/2026 — kiểm trên đĩa commit
  2b6d9ca, tự chạy lại 80/80). Hai ca test cũ viết lại được chấp nhận (khẳng định cũ mã
  hóa đúng hành vi cấp-trước — chính là lỗi; bản viết lại khớp luật cộng dồn, khai rõ,
  không phải nới lỏng). PHÂN XỬ ĐIỂM RANH GIỚI: GIỮ nguyên cách Thi công đã làm — người
  vào làm sau ngày 01/01 của năm (kể cả vào tháng 1, ví dụ 05/01) đều thuộc diện cộng
  dồn; chỉ người đã làm từ trước 01/01 mới giữ hạn mức cả năm từ đầu năm; miễn trừ riêng
  cho người vào tháng 1 sẽ tái tạo cấp-trước ở quy mô nhỏ. Phiếu QC kiểm lại đã phát.
- KIẾN TRÚC SƯ ĐỐI CHIẾU DELTA ĐK-2-D1: ĐẠT LỚP 3 (05/12/2026 — kiểm trên đĩa commit
  b7ef02e, 2 ảnh thật, tự chạy lại 81/81). Cách suy biến trung thực cho trường khung cũ
  không có (bỏ khung thuế thay vì suy diễn lại · không in % · không dòng công đoàn · ghi
  rõ «theo khung tính cũ» ở diễn giải) được GHI NHẬN THÀNH CÁCH LÀM CHUẨN cho các định
  dạng cũ về sau. Quan sát Tổng hợp năm được ghi nhận, không cần sửa. Phiếu QC kiểm lại
  đã phát — đây là cổng cuối của đợt đổi khung tính (cùng phiếu kiểm lại ĐK-1-D1).
