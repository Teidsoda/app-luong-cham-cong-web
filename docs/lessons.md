# lessons.md — Bài học lỗi cũ (mỗi dòng mang nhãn lớp lỗi theo H-04)
- 28/11/2026 [môi trường] create-next-app cài Next 15.5.6 đã có CVE công bố:
  scaffold phải kiểm cảnh báo bảo mật của bản mặc định và nâng bản vá ngay,
  không để tới GĐ cứng hóa mới phát hiện.
- 28/11/2026 [kiểm chứng] So sánh cột uuid với chuỗi rỗng (ne(id, "")) làm PostgreSQL
  lỗi "invalid input syntax for type uuid" ở runtime — test service không bắt được vì
  không gọi đúng đường này; cổng ảnh chụp/chạy thật bắt được. Mọi hàm đọc theo id phải
  có test gọi qua service tương ứng.
- 28/11/2026 [đồng bộ] Mốc đồng bộ phải là hash THẬT của file SAU lần ghi nhật ký gần nhất:
  ghi nhật ký làm file đổi, ghi mốc trước khi ghi nhật ký sẽ làm lần đồng bộ sau tưởng nhầm
  dữ liệu đã đổi. Mọi đường push/pull phải chốt hash sau thao tác ghi cuối cùng.
- 28/11/2026 [đồng bộ] Máy chưa từng đồng bộ (chưa có mốc chung) không được coi là "đã sửa
  dữ liệu": nếu server đã có file thì máy mới nhận bản server làm mốc đầu (file hiện tại vẫn
  lưu dự phòng), nếu server chưa có file thì máy đầu tiên đẩy lên lập mốc.
- 28/11/2026 [trình tự] Đợt thi công chạy song song với lúc Kiến trúc sư ban hành thay đổi kiến
  trúc làm lát bị trả «chưa đạt» dù phần nghiệp vụ đúng. Luật rút ra (phán quyết 28/11/2026):
  trước mỗi đợt làm phải xác nhận đã đọc thông điệp mới nhất của Kiến trúc sư, và ghi câu xác
  nhận đó ở đầu mọi báo cáo.
- 28/11/2026 [vận hành] Hai tiến trình `next build` chạy đồng thời (một cái bị nền hóa còn sót)
  phá lẫn nhau thư mục .next: build lỗi ENOENT ở bước chép file standalone dù code không lỗi.
  Trước khi build lại phải chắc không còn tiến trình build/server cũ nào chạy.
- 28/11/2026 [đồng bộ] Mọi đường lỗi của đồng bộ (gồm lỗi tải object và giải mã) phải nằm trong
  vùng ghi SYNC_FAIL — lỗi xảy ra trước vùng try chính từng làm thất bại đồng bộ mà nhật ký trống.
- drizzle-kit generate HỎI TƯƠNG TÁC (create hay rename cột) khi schema bỏ/thêm cột —
  chạy qua exec không TTY thì TREO vô hạn, không có output. Cách xử lý đã dùng ở migration
  0005: viết tay file SQL + snapshot (sao từ snapshot trước, sửa cấu trúc JSON, prevId trỏ
  snapshot cũ) + thêm dòng vào meta/_journal.json; migrator lúc chạy chỉ cần SQL + journal.
  Sau đó PHẢI tự kiểm SQL migration trên dữ liệu mẫu bằng sqlite3 trước khi tin.
- Đổi định dạng SlipData (phiếu đóng băng lưu JSON): phiếu đã chốt ở định dạng cũ sẽ đọc ra
  undefined ở các trường mới — khi đổi khung tính phải tuyên bố rõ dữ liệu đóng băng cũ xử lý
  thế nào (đợt này: không chuyển đổi vì chưa có dữ liệu thật; bản local chỉ là dữ liệu thử).
