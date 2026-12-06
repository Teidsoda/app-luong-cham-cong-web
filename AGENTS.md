# AGENTS.md — App Tính lương & Chấm công (DNME, Nhóm C — Quản lý nội bộ)
# Luật thi công của repo này. Giữ dưới 200 dòng. Cũng dùng làm CLAUDE.md.
# Căn cứ: Chuẩn DNME v1.3 (00-CHUAN-KIEN-TRUC-SU-TRUONG-DNME-v1.3.md).

## Dự án là gì
- App nội bộ tính lương & chấm công cho 1 đơn vị dưới 10 nhân viên.
- Chỉ 2 người dùng: Quản trị và Kế toán. Nhân viên KHÔNG đăng nhập,
  chỉ nhận phiếu lương qua file xuất (PDF/ảnh) — việc của lát sau.
- Cấu trúc: Dashboard + 5 tab (Chấm công · Tính lương · Cài đặt · Phụ cấp ·
  Bảng lương) + mục Nhân viên riêng ngoài 5 tab. (Tab «Chế độ» đã đổi thành
  màn Cài đặt giá trị hiện hành — xem mục Thay đổi số 3.) Mỗi lát làm đúng
  phạm vi brief của lát đó, không làm trước lát sau.

## Nguồn sự thật (đọc trước khi code, theo thứ tự)
1. PROGRESS.md — dự án đang ở đâu (đọc ĐẦU mỗi phiên, H-01).
2. DECISIONS.md — quyết định đã chốt, không tự đảo ngược (H-02).
3. SPEC hiệu lực: ~/workspace/app-luong-cham-cong/SPEC-GD1.md
   (thư mục cha của code/, ngoài repo) — việc phải làm. Phạm vi đã đổi theo
   Quyết định thay đổi số 3 thì SPEC-KHUNG-TINH-MOI.md + THAY-DOI-SO-3.md
   (cùng thư mục) là nguồn sự thật thay thế — xem QĐ-10 trong DECISIONS.md.
4. File chi tiết đã khóa trong ~/workspace/app-luong-cham-cong/:
   CHI-TIET-MUC-NHAN-VIEN.md, CHI-TIET-TAB-CHE-DO.md, và file của lát
   đang làm (trừ phần đã bị Thay đổi số 3 thay thế). MÂU THUẪN SPEC ↔ file
   chi tiết: file chi tiết THẮNG, và phải báo Kiến trúc sư — không tự quyết.
5. docs/lessons.md — lỗi cũ không được lặp lại.
6. Điều lệ dự án: ~/workspace/app-luong-cham-cong/DIEU-PHOI-DU-AN.md.
   Kiến trúc sư trưởng là đầu mối duy nhất phân xử SPEC/kiến trúc.

## Lệnh (gõ đúng như này, quản lý gói bằng npm — đã khóa package-lock)
- Cài: npm install
- Chạy: npm run dev
- Kiểm chứng chuẩn: npm run lint && npm run typecheck && npm test && npm run build
- Migration SQLite: npm run db:generate rồi npm run db:migrate (không sửa DB tay)

## Stack đã khóa (chỉ dùng package này; cần package mới thì DỪNG và hỏi)
- Next.js 15.5.29 (App Router) + React 19.1 + TypeScript strict.
- Tailwind CSS v4 (qua @tailwindcss/postcss) + shadcn/ui (lát giao diện,
  copy vào src/components/ui, chưa cài ở bước scaffold).
- libSQL (@libsql/client) + Drizzle ORM 0.44 — MỘT nguồn dữ liệu duy nhất phía máy chủ,
  kết nối chỉ qua biến môi trường DATABASE_URL/DATABASE_AUTH_TOKEN (xem mục Thay đổi kiến trúc số 2).
- Validate: Zod 3.25 — cùng 1 schema ở client LẪN server.
- Form: React Hook Form (cài ở bước tính năng đầu tiên cần form, theo SPEC).
- Auth: Auth.js (NextAuth v5) + mật khẩu hash bcrypt/Argon2 — cài ở Lát 1
  bước (b); session cookie HttpOnly + Secure + SameSite.
- Test: Vitest 3.2 (unit) + Playwright (e2e, cài khi có luồng người dùng).
- Ngoài danh sách này = package lạ: dừng, xin Kiến trúc sư duyệt trước.

## Cấu trúc (Chuẩn v1.3 Mục 3.2 — không trộn lớp)
- src/app/ = routing + page, chỉ hiển thị, không chứa logic tính.
- src/components/ui/ = shadcn gốc — KHÔNG sửa trực tiếp; bọc ở components/custom/.
- src/features/<tên>/ = mỗi tính năng 1 thư mục: ui + hook + service + schema.
- src/lib/ = auth, db (Drizzle schema ở lib/db/schema.ts), logger, utils chung.
- src/server/ = server actions / API routes — kiểm quyền + validate TẠI ĐÂY.
- src/engine/ = logic tính thuần (lát sau), không import UI/DB.
- src/tests/ = Vitest. docs/ = lessons.md và tài liệu repo. fixtures/ = dữ liệu mẫu.
- Luật phụ thuộc: UI → Features → Server/Engine → DB.

## Luật cứng nghiệp vụ Lát 1 (đã khóa — không tự chế, không tự đổi)
- Mã nhân viên tự sinh NV01, NV02… tăng dần, không sửa tay, KHÔNG tái sử
  dụng mã của người đã nghỉ (bộ đếm riêng, không lấy max(mã)+1 khi có nghỉ).
- KHÔNG xóa cứng hồ sơ nhân viên bao giờ: nghỉ = trạng thái «Đã nghỉ» +
  ngày nghỉ. Mọi bảng nghiệp vụ quan trọng dùng xóa mềm deleted_at.
- Lương tháng / đơn giá ngày / căn cứ đóng BH là LỊCH SỬ theo tháng hiệu
  lực: đổi = thêm dòng (trường · cũ · mới · hiệu lực từ tháng), không sửa
  đè; kỳ đã chốt xem lại phải ra đúng số cũ.
- Loại lao động: Văn phòng / Thợ chính thức / Thợ thời vụ. Thợ thời vụ thì
  căn cứ đóng BH khóa trống. Chính thức/văn phòng thiếu căn cứ BH: cảnh báo
  khi lưu (không chặn cứng ở Nhân viên), chặn ở kiểm tra đầu vào Tính lương.
- Chức vụ là danh sách cố định 5: Giám đốc · Trưởng phòng · Kỹ sư ·
  Đội trưởng · Công nhân. Không nhập tự do.
- Người phụ thuộc chỉ giữ CON SỐ tổng (Thay đổi số 3 — bỏ danh sách từng
  người). KHÔNG còn CCCD trong hồ sơ (đã bỏ hẳn, migration 0005); hồ sơ có
  mã số thuế cá nhân. Mọi lần sửa hồ sơ đều ghi nhật ký.
- Phân quyền deny-by-default, kiểm ở server cho từng object: vai Kế toán
  KHÔNG vào được quản trị người dùng/tài khoản; chỉ Quản trị quản lý tài khoản.
- Màn Cài đặt là kho tham số DUY NHẤT (Thay đổi số 3): mọi tỉ lệ/hệ số/hạn
  mức là GIÁ TRỊ HIỆN HÀNH duy nhất trong app_settings (tiền tố calc., qua
  services/calc-settings.ts); sửa là áp dụng ngay cho kỳ chưa chốt. Tính
  lương không chứa số cứng (luật cho mọi lát).
- Lịch lễ theo NĂM, sửa được; mặc định 11 ngày theo Điều 112 BLLĐ 2019.
- Nhật ký hệ thống ghi: ai · làm gì · với dữ liệu của ai · lúc nào ·
  giá trị cũ → mới (với thao tác sửa). Nhật ký là yêu cầu cứng từ GĐ1.
- Sao lưu/khôi phục: phải khôi phục được toàn bộ dữ liệu; thao tác khôi
  phục chỉ vai Quản trị, có ghi nhật ký, có bước xác nhận rõ ràng.

## Luật cứng kỹ thuật và bảo mật (OWASP — Chuẩn v1.3 Mục 5)
- Validate mọi input bằng Zod ở server; lỗi trả về { code, message, field? }.
- Tiền là số nguyên đồng ở tầng hiển thị/phiếu; phép tính trung gian không
  làm tròn; không dùng float cho tiền khi lưu — lưu số nguyên đồng (bigint
  hoặc integer tùy biên độ SPEC) kèm đơn vị rõ ràng.
- Mật khẩu không lưu dạng rõ; không tự chế mã hóa; secret chỉ ở env,
  TUYỆT ĐỐI không đưa key/password vào AGENTS.md, SPEC, prompt hay code.
- Không commit .env (chỉ .env.example không giá trị thật).
- Header bảo mật mặc định của Next, tắt debug, không lộ stack trace ra UI.
- Rate limit cho đăng nhập (áp ở bước auth); khóa/tạm dừng theo SPEC nếu có.
- Phân trang bắt buộc cho danh sách (mặc định 20/trang).
- Mọi bảng có id, created_at, updated_at; migration có version.
- Dữ liệu mẫu để ở fixtures/ và ghi rõ MOCK; dữ liệu thật của đơn vị và
  dữ liệu của app tham khảo bên ngoài TUYỆT ĐỐI không đưa vào repo/test.

## Giao diện (Chuẩn v1.3 Mục 3.4–3.5, chống AI-slop)
- White-label: KHÔNG tên/logo DNME trên bề mặt sản phẩm. Chỉ một dòng nhỏ
  «Bản quyền thuộc DNME» ở chân app. Tên đơn vị trên phiếu là trường khai báo.
- Màu qua semantic token trong src/app/globals.css (gói theme, QC sở hữu):
  xanh chính #0D40B5 · cam nhấn #F46319 · navy #0F286A. Cấm hex thô trong
  component; cấm sửa engine/component để đổi giao diện.
- Số liệu hiển thị qua lớp .num (mono, tabular-nums, căn phải).
- Giao diện tiếng Việt, mật độ kiểu bảng tính, không trang trí thừa,
  không gradient/icon trang trí kiểu AI-slop.

## Vòng đời phiên và bàn giao
- Đầu phiên: đọc PROGRESS.md + DECISIONS.md, chạy lệnh kiểm chứng chuẩn
  để biết trạng thái thật trước khi làm.
- Làm từng lát nhỏ theo brief (Phiếu N-01, hợp đồng 5 trường H-09):
  Plan → Code 1 lát → Tự check → Báo cáo.
- Cuối phiên/bàn giao: cập nhật PROGRESS.md; quyết định mới ghi vào
  DECISIONS.md (không sửa lặng lẽ mục cũ). Báo cáo theo khung 3 mục:
  đã làm gì · bằng chứng kiểm chứng tự chạy · còn vướng gì.
- Chỉ ĐỀ XUẤT trạng thái task; người kiểm (Kiến trúc sư/QC) mới chuyển
  sang «đạt» khi có bằng chứng (H-08). Mặc định là CHƯA ĐẠT (N-03).
- Task có bề mặt người dùng chỉ đóng sau Cổng QC + ảnh chụp thật.

## Điều kiện dừng (dừng điểm đó, báo Kiến trúc sư, không tự xử)
- Vướng luật nghiệp vụ/SPEC, SPEC ↔ chi tiết mâu thuẫn, thiếu căn cứ pháp lý.
- Cần package/thư viện ngoài danh sách đã khóa ở trên.
- Kết quả kiểm chứng lệch ca số khóa của SPEC hoặc hồi quy lát trước đỏ.
- Cùng 1 tiêu chí rớt QC 2 lần liên tiếp: dừng, đưa lên phân xử (N-02).

## Không được chạm
- Các file SPEC/chi tiết ở ~/workspace/app-luong-cham-cong/ (chỉ Kiến trúc
  sư sửa, sau khi anh Đạt duyệt).
- drizzle/ migration đã chạy trên dữ liệu thật (chỉ thêm migration mới).
- src/components/ui/ (shadcn gốc) — bọc ở components/custom/.

## Xong việc (1 lát) là khi
- [ ] Lệnh kiểm chứng chuẩn xanh hết (lint · typecheck · test · build).
- [ ] Mọi tiêu chí đóng của brief lát đó có bằng chứng tự chạy đính kèm.
- [ ] Đã cập nhật PROGRESS.md và báo cáo 3 mục về chat Kiến trúc sư.
- [ ] Không mở rộng phạm vi ngoài SPEC/brief của lát.

## Luật báo cáo với Kiến trúc sư (phán quyết 28/11/2026)
- Trước mỗi đợt làm: xác nhận đã đọc phán quyết/thông điệp MỚI NHẤT của Kiến trúc sư; mọi báo cáo
  về Kiến trúc sư MỞ ĐẦU bằng câu xác nhận đã đọc đủ các thông điệp thay đổi liên quan.

## Thay đổi kiến trúc số 2 (Quyết định kiến trúc số 2, SPEC-WEB hiệu lực 05/12/2026)
- App là ỨNG DỤNG WEB: trình duyệt chỉ là màn hình; toàn bộ dữ liệu nằm ở MỘT nguồn duy nhất
  phía máy chủ (libSQL — Chặng 1 Turso trên Vercel, Chặng 2 libSQL trên VPS công ty; đổi chặng
  chỉ đổi cấu hình kết nối + chuyển dữ liệu, không làm lại code). Không còn file dữ liệu trên
  máy người dùng, không còn đồng bộ, không còn xung đột hai bản.
- ĐÃ GỠ HẲN khỏi repo: vỏ Electron + bộ cài, dịch vụ đồng bộ S3 + nút Đồng bộ + Cài đặt đồng bộ,
  vai trò máy + cổng MACHINE_VIEW_ONLY, file cấu hình máy (app-config.json), driver better-sqlite3
  (bản web không còn module native). Tài liệu triển khai desktop + phương án đóng gói/đồng bộ là
  hồ sơ lịch sử, không còn hiệu lực.
- Cổng chỉ-xem THEO TÀI KHOẢN (src/server/write-gate.ts): tài khoản được đánh dấu «chỉ xem»
  (cờ view_only trên tài khoản, Quản trị đặt ở mục Người dùng) bị chặn MỌI thao tác ghi ở tầng
  service (403 ACCOUNT_VIEW_ONLY) kể cả khi có vai Quản trị — ẩn nút chỉ là lớp trình bày.
- Đăng nhập: mật khẩu băm trong DB; giới hạn đăng nhập sai ở src/lib/login-guard.ts (10 lần sai /
  cửa sổ 5 phút → khóa tạm thời 5 phút, đăng nhập đúng xóa bộ đếm).
- Cài đặt chung (tên đơn vị trên phiếu) lưu trong DB (bảng app_settings), không còn cấu hình máy.
- Sao lưu: trong app = xuất/khôi phục JSON (chỉ Quản trị, có xác nhận, có nhật ký); sao lưu chính
  của bản web là sao lưu tự động hằng ngày ở tầng vận hành máy chủ (Lát W3 dựng).
- SPEC hiệu lực cho nền tảng: ~/workspace/app-luong-cham-cong/SPEC-WEB.md; luật nghiệp vụ vẫn theo
  SPEC-GD1 + các file chi tiết đã khóa như cũ.

## Thay đổi số 3 (Quyết định thay đổi số 3, SPEC-KHUNG-TINH-MOI hiệu lực 05/12/2026)
- Khung tính MỚI thay khung GĐ1: một mô hình ngày công duy nhất — đơn giá ngày × hl
  (hl = lv + P + L); phụ cấp cộng thẳng theo tháng (Ăn trưa = không chịu thuế, 3 khoản
  còn lại chịu thuế); tăng ca MỘT hệ số ở Cài đặt, phần (hệ số − 1) miễn thuế; chờ việc
  50% theo ngày, trực đêm ×1,5 (hằng số định nghĩa trong engine); nghỉ không lương
  ≥ 14 ngày/tháng hoặc căn cứ BH = 0 → không đóng BH cả hai phía; trần BH = 20 × mức
  gốc ở Cài đặt; tổng chi phí công ty = tổng thu nhập + BH công ty + công đoàn.
- Giữ nguyên 3 cơ chế DNME: ngày 0 ăn hạn phép 12 ngày theo thứ tự thời gian (ngày 0
  rơi vào ngày lễ/ngày nghỉ tuần KHÔNG ăn phép) · tạm ứng vượt thành nợ kỳ sau, thực
  lãnh tối thiểu 0 · thưởng Tết đợt riêng, thuế cộng vào tháng trả.
- Đáp án nghiệm thu = 3 ca A/B/C ở Mục 7 SPEC-KHUNG-TINH-MOI (đúng từng đồng); bộ ca
  số khóa khung cũ + tổng kỳ 11/2026 50.936.538đ là hồ sơ lịch sử, hết vai trò đáp án.
- Hồ sơ nhân viên gọn (QĐ-10): bỏ CCCD + danh sách phụ thuộc → con số; thêm mã số thuế.
