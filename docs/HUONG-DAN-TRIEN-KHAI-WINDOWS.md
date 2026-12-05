# HƯỚNG DẪN TRIỂN KHAI TRÊN MÁY WINDOWS — App Tính lương & Chấm công DNME

**Dành cho buổi triển khai trên máy thật (máy kế toán trước, sau đó máy xem của anh Đạt).**
Mỗi bước đều ghi **kết quả mong đợi** để tự kiểm chứng ngay tại chỗ. Chỗ nào kết quả khác
mong đợi thì DỪNG ở bước đó và báo Kiến trúc sư/QC — không tự improvisation.

**Luật khóa bí mật (không có ngoại lệ):** khóa truy cập kho R2 và khóa mã hóa CHỈ được
nhập trực tiếp trong màn Cài đặt của app trên từng máy. Không gửi khóa qua chat, không
ghi ra giấy dán màn hình, không chụp màn hình có chứa khóa, không lưu vào file trung gian.

---

## 0. Chuẩn bị trước buổi

| Cần có | Ai chuẩn bị | Ghi chú |
|---|---|---|
| Máy kế toán (Máy sửa) chạy Windows 10/11, còn ≥ 3 GB trống | Kế toán | Máy cài app chính |
| Máy của anh Đạt (Máy xem) | Anh Đạt | Có thể làm cùng buổi hoặc buổi sau |
| Tài khoản Cloudflare (miễn phí) | Anh Đạt tự tạo tại buổi | Cloudflare có thể yêu cầu sẵn thẻ thanh toán để kích hoạt R2 dù dùng gói miễn phí |
| Thư mục code của dự án (bản mới nhất trên repo) | Thi công/QC mang theo (USB hoặc tải về máy) | Thư mục `app-luong-cham-cong` trong repo |
| Mạng internet trong lúc cài đặt + tạo kho | Cả hai máy | Sau khi cài xong, app chạy KHÔNG cần mạng (chỉ đồng bộ mới cần) |

## 1. Cài công cụ build trên máy kế toán (chỉ làm 1 lần)

1. Cài **Node.js bản LTS** từ https://nodejs.org (bản Windows Installer 64-bit).
   Mở cửa sổ lệnh (PowerShell) gõ `node --version` → **mong đợi:** hiện số phiên bản
   dạng `v24.x.x`. Gõ `npm --version` → hiện số phiên bản.
2. (Khuyên dùng) Cài **Git** từ https://git-scm.com để lấy code; nếu không, chép thư
   mục code bằng USB cũng được.

## 2. Lấy code và cài thư viện

1. Lấy thư mục code về máy, mở PowerShell tại thư mục `app-luong-cham-cong` (thư mục
   có file `package.json`).
2. Gõ: `npm install`
   **Mong đợi:** chạy vài phút, kết thúc không có dòng lỗi đỏ `npm error` ở cuối.
3. **Bước bằng chứng bắt buộc — kiểm tra bảo mật thư viện:** gõ `npm audit`
   **Mong đợi:** hiện bảng tổng kết số lỗ hổng theo mức độ. Chụp lại/chép lại con số
   tổng kết gửi QC. Nếu có lỗ hổng mức **critical** hoặc **high** nằm ở `exceljs`
   hoặc `electron` → DỪNG buổi triển khai ở đây và báo Kiến trúc sư phân xử (theo
   điều kiện của quyết định dùng exceljs). Các mức thấp hơn: ghi nhận, đi tiếp.
4. **LUẬT ĐỨNG (rút từ sự cố 29/11/2026 — không có ngoại lệ):** sau MỌI lần
   `npm install`/cài lại trên máy build — kể cả chỉ thay gói code mới — PHẢI
   chạy lại TOÀN BỘ `npm test` VÀ kiểm tra nạp thử thư viện native TRƯỚC khi
   đóng gói:
   `node -e "const db=require('better-sqlite3')(':memory:'); db.exec('create table t(x)'); console.log('SQLITE OK')"`
   **Mong đợi:** test đạt toàn bộ và lệnh nạp thử in `SQLITE OK`. Sự cố 29/11:
   một lần cài lại không lấy được file nhị phân của better-sqlite3 (tải file
   dựng sẵn lỗi, biên dịch dự phòng cần Visual Studio), các lần test đạt thuộc
   lần cài TRƯỚC nên không ai biết — lỗi lọt thẳng tới khâu đóng gói và bản
   cài mở không lên. Thiếu một trong hai kiểm chứng này thì KHÔNG đóng gói.

## 3. Đóng gói bộ cài

1. Trong cùng thư mục, gõ: `npm run dist:win`
   Lệnh này tự làm 4 việc: build app → chuẩn bị bản standalone → tải kèm node.exe
   bản Windows → đóng gói bộ cài NSIS.
   **Mong đợi:** kết thúc bằng dòng thông báo của electron-builder, và trong thư mục
   `dist\` có file cài đặt tên dạng `TinhLuongChamCong Setup 0.1.0.exe` (khoảng
   150–200 MB). Lần chạy đầu có thể lâu (tải Electron + node.exe).
2. Nếu lỗi ở bước tải node.exe (mạng chặn nodejs.org): mở file
   `scripts/fetch-node-win.mjs`, xem đường dẫn tải trong đó, tải thủ công bằng
   trình duyệt và để file `node.exe` vào thư mục `build\node-win\`, rồi chạy lại.
3. Máy KHÔNG cần cài Visual Studio: app được cấu hình không build lại module
   native khi đóng gói (server chạy bằng node.exe đóng gói kèm, không chạy
   trong Electron). Nếu vẫn gặp lỗi dạng «Could not find any Visual Studio
   installation» ở bước electron-builder thì máy đang dùng gói cũ — lấy gói
   triển khai mới nhất (có dòng `npmRebuild: false` trong electron-builder.yml)
   rồi chạy lại.
4. **Kiểm tra khói bắt buộc trước khi cài (hai điều kiện, thiếu một là DỪNG):**
   (a) mở thư mục `dist\win-unpacked\resources\standalone\node_modules\` —
   PHẢI thấy thư mục `next` bên trong. Công cụ đóng gói mặc định bỏ qua thư
   mục tên `node_modules` khi chép tài nguyên; cấu hình của app đã khai riêng
   để giữ nó, nhưng nếu kiểm tra này trống thì bản cài sẽ mở không lên
   (server báo thiếu module).
   (b) PHẢI thấy file `better_sqlite3.node` tại
   `dist\win-unpacked\resources\standalone\node_modules\better-sqlite3\build\Release\`
   — thiếu file này thì server lên được nhưng chết khi chạm cơ sở dữ liệu.
   Cả hai điều kiện đạt mới đi tiếp mục 4; thiếu thì không cài, báo Thi công.

## 4. Cài app trên máy kế toán (Máy sửa)

1. Chạy file `dist\TinhLuongChamCong Setup 0.1.0.exe`, giữ mặc định, bấm Next tới
   khi xong. **Mong đợi:** trên desktop có biểu tượng **Tính lương & Chấm công**.
   Dự phòng: bản cài đặt cho người dùng hiện tại, bình thường không cần quyền quản
   trị; nếu Windows vẫn đòi quyền quản trị mà máy không có, DỪNG LẠI và báo trước
   cho anh Đạt/Kiến trúc sư để xử lý — đừng cài bằng tài khoản lạ, để buổi không đứng.
2. Mở app bằng biểu tượng. Lần đầu app mở chậm hơn bình thường (đang tạo dữ liệu).
   **Mong đợi:** hiện màn hình đăng nhập.
3. Mở thư mục `%APPDATA%\TinhLuongChamCong\` (gõ đường dẫn này vào thanh địa chỉ
   của File Explorer). **Mong đợi có:** `data.db` (đúng 1 file dữ liệu),
   `app-config.json`, và `MAT-KHAU-LAN-DAU.txt`.
4. Mở `MAT-KHAU-LAN-DAU.txt`, dùng tên đăng nhập + mật khẩu trong đó để đăng nhập.
   **Mong đợi:** vào được app với vai Quản trị.
5. **Ngay sau đó, bắt buộc:** vào mục **Người dùng** → đổi mật khẩu Quản trị thành
   mật khẩu riêng của công ty → tạo tài khoản **Kế toán** cho chị kế toán → quay lại
   thư mục trên và **xóa file `MAT-KHAU-LAN-DAU.txt`**.
6. Vào **Cài đặt**: chọn vai trò máy = **Máy sửa** (máy kế toán). **Mong đợi:** app
   ghi nhận, các nút sửa dùng bình thường.

## 5. Tạo kho đồng bộ Cloudflare R2 (anh Đạt làm, trên trình duyệt)

1. Đăng nhập Cloudflare → mục **R2 Object Storage** → tạo bucket, đặt tên ví dụ
   `dnme-luong` (tên thực tế do anh Đạt chọn, ghi lại để nhập ở bước 6).
2. Trong R2 → **Manage R2 API Tokens** → tạo token/API key có quyền đọc+ghi đúng
   bucket vừa tạo. Cloudflare hiện **Access Key ID** và **Secret Access Key** —
   Secret chỉ hiện MỘT lần.
   ⚠️ Không chép hai khóa này vào bất kỳ đâu ngoài màn Cài đặt của app ở bước 6.
   Mở sẵn trang này (hoặc tạo khóa ngay trước bước 6) để nhập thẳng.
3. Ghi lại **địa chỉ endpoint** của tài khoản R2, dạng
   `https://<mã-tài-khoản>.r2.cloudflarestorage.com` (hiện trong trang R2).

## 6. Cấu hình đồng bộ trên máy kế toán + đồng bộ lần đầu

1. Trong app → **Cài đặt** → mục đồng bộ S3, nhập: địa chỉ endpoint (bước 5.3) ·
   tên bucket (5.1) · tên object: giữ mặc định `du-lieu-luong.enc` · Access Key ID
   và Secret Access Key (5.2).
2. **Khóa mã hóa** (mục riêng, KHÔNG phải khóa S3): tự đặt một mật khẩu mã hóa mạnh
   của công ty. Đây là bí mật dùng chung cho cả 2 máy — mất khóa này là không đọc
   lại được file trên kho. Cất giữ ở nơi an toàn của công ty (ví dụ két/mật khẩu
   quản lý của anh Đạt), không dán gần máy.
3. Bấm **Kiểm tra kết nối** → **mong đợi:** báo kết nối được. Ở lần đầu tiên, kết
   quả có thể ghi dạng «kết nối được — bucket chưa có object»: đó là bình thường
   (chưa có gì được đẩy lên), KHÔNG phải lỗi.
4. Ra màn hình chính, bấm nút **Đồng bộ** → **mong đợi:** báo đã đẩy bản máy lên
   (lần đầu máy mới hơn nên app đẩy lên). Vào lại trang R2 trên trình duyệt →
   bucket có đúng 1 object `du-lieu-luong.enc`.

## 7. Cài app trên máy anh Đạt (Máy xem)

⚠️ **Thứ tự ở bước này rất quan trọng:** tài khoản người dùng nằm trong CHÍNH file
dữ liệu được đồng bộ. Lần kéo dữ liệu đầu tiên sẽ thay toàn bộ tài khoản cục bộ của
máy xem bằng bộ tài khoản của máy kế toán — vì vậy KHÔNG đổi mật khẩu Quản trị «của
máy xem» trước khi kéo (đổi xong cũng bị ghi đè, mất tác dụng, dễ tưởng app lỗi).
Mật khẩu lần đầu của máy xem CHỈ dùng để vào được màn Cài đặt khi máy chưa có dữ liệu.

1. Chép file Setup từ máy kế toán sang (USB/mạng nội bộ), cài như bước 4.1–4.4:
   đăng nhập lần đầu bằng file `MAT-KHAU-LAN-DAU.txt` CỦA MÁY NÀY. Chưa đổi mật
   khẩu ở bước này.
2. **Cài đặt** → vai trò máy = **Máy xem**.
3. Nhập cấu hình đồng bộ GIỐNG HỆT máy kế toán (endpoint · bucket · object ·
   Access Key · Secret) và **cùng một khóa mã hóa**.
4. Bấm **Đồng bộ** → **mong đợi:** app kéo file từ kho về (bản server mới hơn),
   dữ liệu nhân viên/tham số đã có trên máy kế toán hiện đầy đủ trên máy này.
5. Đăng xuất rồi đăng nhập lại → **mong đợi (kết quả chuẩn của bước này):** sau lần
   kéo đầu tiên, máy xem đăng nhập bằng ĐÚNG tài khoản đã đặt trên máy kế toán;
   mật khẩu lần đầu của máy xem không còn dùng được — đó là đúng thiết kế, không
   phải lỗi. Xóa file `MAT-KHAU-LAN-DAU.txt` của máy xem.
6. Kiểm chứng khóa sửa: thử bấm sửa một hồ sơ → **mong đợi:** app từ chối với
   thông báo máy xem chỉ xem. Đây là hành vi đúng, không phải lỗi.

## 8. Kiểm chứng cuối buổi (checklist ký nhận)

- [ ] Máy kế toán: đăng nhập được cả 2 tài khoản (Quản trị, Kế toán).
- [ ] Máy kế toán: thư mục dữ liệu chỉ có đúng 1 file `data.db`.
- [ ] Đã có kết quả `npm audit` gửi QC (bước 2.3).
- [ ] Bucket R2 có đúng 1 object `du-lieu-luong.enc`; file tải về bằng trình duyệt
      mở ra là dữ liệu đã mã hóa (không đọc được) — đúng thiết kế.
- [ ] Máy xem kéo được dữ liệu về và bị khóa sửa ở tầng xử lý.
- [ ] **Trước mọi thử nghiệm đổi dữ liệu:** tạo bản sao lưu — chép toàn bộ thư mục
      `%APPDATA%\TinhLuongChamCong\` của máy kế toán sang nơi an toàn (ổ ngoài/USB).
- [ ] Đổi dữ liệu nhỏ trên máy kế toán (ví dụ thêm 1 nhân viên thử) → Đồng bộ →
      máy xem Đồng bộ → thấy thay đổi. Xong thì xóa nhân viên thử (đánh dấu đã
      nghỉ) hoặc khôi phục từ bản sao lưu vừa tạo ở ô trên.
- [ ] App mở và dùng được khi TẮT mạng (ngắt Wi-Fi/dây mạng vẫn đăng nhập và xem
      được dữ liệu — app chạy hoàn toàn trên máy).
- [ ] Máy xem: thư mục dữ liệu cũng chỉ có đúng 1 file `data.db`.
- [ ] Cả hai máy: file `MAT-KHAU-LAN-DAU.txt` đã bị xóa, mật khẩu mặc định không
      còn dùng được.

## 9. Sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| App mở lên báo lỗi không thấy server đóng gói | Bản cài thiếu file — đóng gói lại từ bước 3, kiểm tra thư mục `.next\standalone` có `server.js` trước khi đóng gói |
| Đồng bộ báo XUNG ĐỘT | Đúng thiết kế khi cả hai máy cùng đổi từ lần đồng bộ trước: đọc kỹ ngày giờ 2 bản, chọn bản giữ lại; bản còn lại app tự lưu dự phòng có dấu thời gian trong thư mục dữ liệu |
| Đồng bộ báo lỗi kết nối/chữ ký | Kiểm tra lại endpoint, tên bucket, Access Key; đồng hồ hệ thống của máy phải đúng giờ (lệch nhiều phút là chữ ký S3 hết hiệu lực) |
| Quên khóa mã hóa | Không khôi phục được file trên kho — phải đặt khóa mới ở Cài đặt trên máy sửa rồi đồng bộ đẩy lại từ đầu. Vì vậy bước 6.2 là bắt buộc cất giữ cẩn thận |
| Mất file data.db trên máy sửa | Đồng bộ kéo bản trên kho về (nếu đã từng đẩy lên), hoặc khôi phục từ file sao lưu ở mục Sao lưu |
| Chạy lần đầu mà KHÔNG thấy file `MAT-KHAU-LAN-DAU.txt` trong thư mục dữ liệu | Nghĩa là máy này ĐÃ TỪNG chạy app (thư mục dữ liệu đã tồn tại từ trước): DỪNG LẠI, báo Kiến trúc sư/QC — không cài đè, không tự xử lý |

## 10. Ghi nhận buổi triển khai 29/11/2026 — kết quả audit và phán quyết (đọc trước khi đóng gói)

- Kết quả audit tại máy triển khai: toàn bộ 30 mục (14 trung bình · 13 cao · 3
  nghiêm trọng); chỉ thư viện chạy thật: 6 mục (3 trung bình · 3 cao · 0 nghiêm
  trọng). Cả 3 mục nghiêm trọng đều ở công cụ đóng gói/kiểm thử, không đi vào
  bản cài.
- **Phán quyết cuối của Kiến trúc sư (29/11/2026): điều kiện dừng được gỡ**, với
  một điều kiện tiên quyết: **nâng bản vá của vỏ app Electron trước khi đóng
  gói** — ghim trong `package.json` đã đổi 39.2.7 → **39.8.10**. Vì vậy buổi
  triển khai PHẢI dùng gói code mới có ghim này; gói cũ (39.2.7) không dùng nữa.
- Trình tự bắt buộc TRƯỚC bước 3 (đóng gói): `npm install` (bản mới) → chạy lại
  `npm audit` và `npm audit --omit=dev > audit-prod.txt` → chạy `npm test`
  (toàn bộ test trên máy Windows) → **gửi cả 3 kết quả về cho Thi công/Kiến trúc
  sư**. Kỳ vọng: Electron biến mất khỏi danh sách audit và test đạt toàn bộ.
  Nếu bản vá làm hỏng bước cài đặt/test → DỪNG, báo lại, không ép đi tiếp.
- Các mục được **chấp nhận rủi ro có ghi hồ sơ** (không cần xử lý tại buổi):
  thư viện truy vấn dữ liệu mức cao (định danh SQL — đã rà code chứng thực mọi
  định danh cố định trong code, đầu vào chỉ qua tham số hóa; sẽ nâng cấp ở lát
  riêng sau triển khai) · thư viện xử lý CSS mức cao (chỉ chạy lúc build với CSS
  của app) · thư viện kiểm tra dữ liệu zod mức cao (mã lỗi đi kèm đã bị cơ quan
  cấp số hủy bỏ; không có bản vá cho dòng bản hiện tại) · mục trung bình của thư
  viện Excel qua uuid (dưới ngưỡng dừng) · nhóm công cụ đóng gói/kiểm thử và
  extract-zip (chỉ chạy trên máy build, không vào bản cài).
- Chỉ thị giữ nguyên: **không chạy `npm audit fix --force`**, không tự đổi
  phiên bản thư viện nào ngoài ghim Electron đã phán quyết ở trên.
- **Phân xử bổ sung (29/11/2026) sau khi kiểm chứng tại máy Windows:** bản vá
  Electron 39.8.10 đã dọn sạch mọi khuyến cáo có bản vá trong dòng 39 (khoảng
  46 → còn 12); 12 mục còn lại không có bản vá ở dòng 39.x và đều thuộc các bề
  mặt app không dùng (webview, extension, mở liên kết ngoài, giao thức tùy
  chỉnh, nội dung lạ, offscreen…) — **được chấp nhận có ghi hồ sơ**, KHÔNG nhảy
  lên Electron 45 trong buổi này. Ràng buộc đứng: chấp nhận này gắn với cấu
  hình bề mặt hiện tại của vỏ app — sau này vỏ mà thêm các bề mặt kể trên thì
  phải đánh giá lại Electron trước khi phát hành.
- Về test trên máy Windows: bằng chứng đóng cổng là **một lần chạy `npm test`
  sạch trọn vẹn** (đủ 10/10 file, 76/76 ca, không file nào FAILED). Lần chạy
  đầu ghi nhận 76/76 ca đạt nhưng 1 file bị FAILED ở bước dọn dẹp thư mục tạm
  sau khi test xong (lỗi khóa file Windows) — chạy lại để lấy lần chạy sạch;
  nếu vẫn lỗi đúng chỗ dọn dẹp đó, Thi công có phiếu sửa nhỏ riêng cho file
  test, không phải việc của người triển khai tại máy.

**Ghi chú về mật khẩu lần đầu (tồn dư đã biết):** mật khẩu Quản trị lần đầu còn được
lưu trong file `electron-secrets.json` cùng thư mục dữ liệu, kể cả sau khi đã xóa
file `MAT-KHAU-LAN-DAU.txt`. Sau khi đã đổi mật khẩu trong app, mật khẩu gốc đó
không đăng nhập được nữa. Nhưng nếu sau này có thao tác đặt lại dữ liệu về trạng
thái lần đầu (xóa file dữ liệu để app tạo lại từ đầu) thì app sẽ dùng lại đúng mật
khẩu gốc trong file này — vì vậy toàn bộ thư mục dữ liệu phải được giữ như nơi
chứa bí mật, không chia sẻ ra ngoài.
