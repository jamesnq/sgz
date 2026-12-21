# Cấu hình tích hợp CTV tại SGZ

Tài liệu nội bộ. Gửi riêng [hướng dẫn API](./partner-api.md) cho bên tích hợp. Phiên bản này phục vụ một tài khoản CTV, mặc định tắt. Chưa cấu hình ID sản phẩm, giá chiết khấu hoặc khóa thật.

## Chuẩn bị

1. Dùng tài khoản SGZ riêng của CTV chỉ có role `user`. Xác nhận ID trong Users và số dư đã nạp. Mọi đơn API thuộc tài khoản này, dùng chung lịch sử đơn, giao dịch, thông báo và luồng hoàn tiền SGZ. Không tái sử dụng tài khoản cho CTV khác vì tài khoản có quyền xem đơn cũ.
2. Trong Product Variants, đối chiếu từng gói game offline, tài khoản game offline, key game offline và Brawlhalla Mammoth Coin. Lấy ID **biến thể** từ trang chỉnh sửa, kiểm tra sản phẩm cha PUBLIC, gói AVAILABLE hoặc ORDER, biểu mẫu và cách giao. Chỉ thêm từng ID đã chốt cùng mức giảm. Không tự mở gói mới theo tên hoặc danh mục.
3. Tạo khóa trên máy quản trị tin cậy, tránh lưu đầu ra vào log. Ví dụ với Node.js

```sh
node -e "const c=require('node:crypto'),key=c.randomBytes(32).toString('hex');console.log({key,keyHash:c.createHash('sha256').update(key).digest('hex')})"
```

Chia sẻ `key` qua kênh bí mật với quản trị server CTV. Chỉ lưu `keyHash` tại SGZ. Không sử dụng biến NEXT_PUBLIC. Để đổi khóa, thay hash và khởi động lại các tiến trình. Để thu hồi quyền, xóa cấu hình và khởi động lại.

## Cấu hình máy chủ

Đặt biến môi trường `PARTNER_API_CONFIG` thành JSON một dòng theo mẫu dưới đây. Mẫu chứa chỗ trống cố ý không hợp lệ. Thay cả dấu ngoặc nhọn dạng <…> bằng dữ liệu thật. userId, id và discountPercent là số JSON. Mỗi ID xuất hiện một lần, phần trăm từ 0 đến dưới 100. Dùng `variants: []` nếu chỉ muốn tiếp tục tra cứu đơn cũ.

```dotenv
PARTNER_API_CONFIG='{"userId":<ID_CTV>,"keyHash":"<SHA256_HEX>","variants":[{"id":<ID_GOI>,"discountPercent":<PHAN_TRAM>}]}'
```

Giá trừ vào tài khoản bằng `price × quantity - Math.round(price × quantity × discountPercent / 100)`, VND nguyên dương. Không cộng dồn voucher. Gỡ gói khỏi danh sách sẽ chặn mua mới, vẫn cho phép tra cứu đơn cũ của CTV. Không xóa đơn gốc vì mã chống trùng nằm trên bản ghi đơn hàng.

## Triển khai và kiểm tra

- Kiểm tra migration chờ chạy bằng `pnpm payload migrate:status`. Migration `20261213_085604` thêm hai cột nullable và unique index cho orders. Áp dụng bằng quy trình migration của dự án trước khi nhận đơn. Script `pnpm start` hiện chạy migrate trước Next.js. Kiểm tra cả migration khác đang chờ trước khi triển khai.
- Chạy thử trên staging với tài khoản, kho và dữ liệu giả. Xác nhận báo giá, số dư thiếu, gói ngoài danh sách, giá thay đổi, hai POST đồng thời cùng mã chỉ tạo một đơn và một giao dịch. Kiểm tra đơn tự động và đơn thủ công, rồi hoàn thử và xác nhận số dư CTV. Không chạy thử với kho thật nếu chưa cho phép xuất hàng.
- Với đơn thủ công, ghi key hoặc tài khoản vào Delivery Content của **đơn** trước khi hoàn tất. Message dành cho khách cũng được trả khi COMPLETED. Không đặt thông tin nội bộ ở hai trường này. API không tự đọc kho hiện tại của biến thể khi đơn không có nội dung giao. Nếu cần bổ sung thông tin, CTV dùng tài khoản SGZ để xử lý USER_UPDATE.
- Cấu hình HTTPS và tắt log body, header Authorization, cache phản hồi ở proxy. Giới hạn tần suất trong ứng dụng tính theo tiến trình. Nếu có nhiều replica, đặt giới hạn tổng ở gateway. Không đưa dữ liệu thật vào bộ test.
