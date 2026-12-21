# API đặt hàng SubGameZone cho CTV

Khách đăng nhập và thanh toán trên website CTV. Máy chủ CTV xác nhận thanh toán thành công trước khi đặt hàng tại SGZ. SGZ trừ số dư tài khoản CTV. Khách không cần tài khoản SGZ.

Dùng HTTPS và đường dẫn gốc `/api/partner/v1` trên tên miền SGZ đã thống nhất. Gửi header `Authorization: Bearer <API_KEY>` từ máy chủ CTV. Không đưa khóa vào trình duyệt, URL, mã nguồn công khai hoặc nhật ký. Mọi ID, giá và dữ liệu trong ví dụ dưới đây chỉ để minh họa.

## 1. Báo giá trước khi thu tiền

`GET /api/partner/v1/quote?productVariantId=123&quantity=1`

SGZ cấp danh sách ID từng gói được bán. Số lượng là số nguyên 1–100 và phải nằm trong giới hạn của gói. Báo giá không giữ hàng hay khóa giá.

```json
{
  "productVariantId": 123,
  "product": "Sản phẩm minh họa",
  "variant": "Gói minh họa",
  "quantity": 1,
  "expectedTotal": 90000,
  "fields": [{"name":"account","type":"text","label":"Tài khoản","required":true}]
}
```

`expectedTotal` là tổng VND trừ vào số dư CTV sau chiết khấu, độc lập với giá bán lẻ CTV thu của khách. Lưu giá này phía máy chủ. Dùng `fields` để tạo biểu mẫu. Gửi đúng tên trường và kiểu JSON tương ứng. Các trường text, textarea, email và select là chuỗi tối đa 2048 ký tự. Với select, gửi một giá trị `options[].value`. Với number, tuân thủ min/max nếu có. Checkbox nhận boolean và phải là true nếu bắt buộc.

## 2. Tạo đơn sau khi thanh toán

`POST /api/partner/v1/orders` với `Content-Type: application/json`, tối đa 32 KiB.

```json
{
  "externalOrderId": "CTV-2026-001-1",
  "productVariantId": 123,
  "quantity": 1,
  "expectedTotal": 90000,
  "shippingFields": {"account":"player-example"}
}
```

Mỗi dòng hàng dùng một mã duy nhất dài 1–80 ký tự thuộc A–Z, a–z, 0–9, gạch ngang hoặc gạch dưới. Lưu mã gắn với khách trước khi gọi. Không đưa thông tin cá nhân vào mã. Nếu không có trường cần nhập, bỏ qua shippingFields. Không gửi voucher, ID tài khoản SGZ hoặc phần trăm giảm.

HTTP 200 trả trạng thái hiện tại. Đơn tự động có thể trả ngay COMPLETED. Gửi lại cùng mã và cùng dữ liệu lấy lại đơn đã tạo. Mã trùng với nội dung khác trả 409. Không tạo mã mới khi mất kết nối.

## 3. Tra cứu và hiển thị kết quả

`GET /api/partner/v1/orders?externalOrderId=CTV-2026-001-1`

Với đơn chưa hoàn tất, ví dụ phản hồi là `{"orderId":456,"status":"IN_QUEUE"}`.

| Trạng thái | Cách xử lý |
| --- | --- |
| IN_QUEUE, IN_PROCESS | Chờ SGZ xử lý. Tra cứu định kỳ, tăng khoảng cách nếu chờ lâu. |
| USER_UPDATE | CTV mở đơn trong tài khoản SGZ để xem và bổ sung thông tin. |
| COMPLETED | Hiển thị nội dung giao hàng cho đúng người mua. |
| REFUND | Dừng hiển thị nội dung. SGZ hoàn vào số dư CTV. CTV xử lý hoàn tiền cho khách. |

Ví dụ đơn hoàn tất qua xử lý tự động hoặc nhân viên.

```json
{
  "orderId":456,
  "status":"COMPLETED",
  "deliveryContent":{"root":{"type":"root","children":[{"type":"paragraph","children":[{"type":"text","text":"KEY-MINH-HOA"}]}]}},
  "message":null
}
```

Hai trường cuối là JSON Lexical hoặc null. Nội dung bảng có node `type=block` với `fields.blockType=tableBlock`. Ghép `fields.columns[i].header` với `fields.rows[j].cells[i].content` theo chỉ số. Chỉ hiển thị dữ liệu dưới dạng văn bản an toàn. Dịch vụ nạp trực tiếp có thể không có key. Nếu thiếu key của gói cần key, liên hệ SGZ bằng mã đơn, tránh mua lại.

Server CTV phải kiểm tra quyền sở hữu đơn theo phiên khách trước khi hiển thị. Không cho trình duyệt tra cứu trực tiếp bằng khóa CTV. Tắt cache và tránh ghi log nội dung giao hàng, thông tin biểu mẫu hoặc header xác thực.

## Lỗi và thử lại

Lỗi trả JSON dạng `{"error":"PRICE_CHANGED"}`.

| HTTP | Cách xử lý |
| --- | --- |
| 400, 413, 415 | Kiểm tra dữ liệu, kích thước và Content-Type. |
| 401, 403 | Kiểm tra khóa, tài khoản hoặc quyền bán gói với SGZ. |
| 404 | Chưa tìm thấy mã trong tài khoản này. Nếu vừa mất kết nối, thử lại cùng mã và dữ liệu. |
| 409 PRICE_CHANGED | Báo giá lại và đối soát chênh lệch trước khi đặt. |
| 409 ORDER_CONFLICT | Tra cứu đơn cũ và kiểm tra ánh xạ mã, không tự đặt thêm. |
| 422 | Kiểm tra số dư (INSUFFICIENT_BALANCE), biểu mẫu (INVALID_FIELDS), giá hoặc tình trạng gói. |
| 429, 503 hoặc timeout | Chờ rồi tra cứu theo mã cũ, thử lại cùng dữ liệu với thời gian chờ tăng dần. |

Giới hạn mỗi tiến trình SGZ cho từng tài khoản là 10 lần checkout/phút dùng chung với web, 60 lần báo giá/phút và 60 lần tra cứu/phút. Phân bổ lượt tra cứu cho tất cả đơn đang chờ.
