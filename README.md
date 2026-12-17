# Góc Cờ – quán cờ vua 3D online (bản thử)

Một khu vườn cờ nhỏ chạy trên trình duyệt: dạo quanh, chọn bàn, ngồi xuống và đánh cờ vua với người khác theo thời gian thực.

- **Cảnh 3D:** Three.js, toàn bộ dựng bằng hình khối đơn giản (không cần tải mô hình ngoài).
- **Luật cờ:** chess.js. Máy chủ kiểm tra mọi nước đi, nên không gian lận được từ trình duyệt.
- **Chơi online:** Node.js + Express + WebSocket (`ws`). Một máy chủ phục vụ cả trang web lẫn kết nối.

## Chạy trên máy

Cần Node.js 20 trở lên.

```bash
npm install
npm start
```

Mở http://localhost:3000. Muốn thử hai người chơi, mở thêm một tab (hoặc cửa sổ ẩn danh) và vào quán với tên khác.
Người khác trong cùng mạng Wi-Fi có thể vào bằng `http://<IP-máy-bạn>:3000`.

Chạy kiểm thử: `npm test`.

## Cách chơi

| Việc | Cách làm |
|---|---|
| Đi lại | W A S D hoặc phím mũi tên (giữ Shift để chạy), hoặc chạm/bấm vào sàn |
| Xoay góc nhìn | Kéo chuột trên màn hình, lăn chuột để phóng to/thu nhỏ |
| Ngồi | Bấm vào ghế. Ghế sáng màu cầm quân Trắng, ghế sẫm màu cầm quân Đen |
| Đánh cờ | Khi đủ 2 người, ván tự bắt đầu. Bấm quân rồi bấm ô muốn đi (chấm tròn là ô đi được) |
| Khác | Nhìn từ trên, Xin thua (bấm 2 lần), Ván mới (đổi màu quân), Đứng dậy. Enter để trò chuyện |

Rời bàn hoặc mất kết nối giữa ván thì đối thủ được tính thắng.

## Đưa lên mạng miễn phí

### Render (dễ nhất)

1. Đăng nhập https://render.com bằng GitHub.
2. **New → Blueprint**, chọn repo này. Render đọc file `render.yaml` và tạo dịch vụ gói Free.
3. Đợi build xong, Render cho địa chỉ dạng `https://goccuadan.onrender.com`. Gửi link cho bạn bè là chơi được.

Gói Free của Render tự ngủ sau khoảng 15 phút không có ai truy cập; người đầu tiên vào lại sẽ chờ chừng 1 phút để máy chủ thức dậy. Khi đang có người kết nối WebSocket thì máy chủ không ngủ.

### Lựa chọn khác

Fly.io, Railway hoặc một VPS nhỏ đều chạy được: chỉ cần `npm ci` rồi `npm start`, máy chủ đọc cổng từ biến môi trường `PORT`.
Lưu ý: dịch vụ tĩnh như GitHub Pages hay Cloudflare Pages không chạy được phần WebSocket này.

## Cấu trúc

```
server/index.js   máy chủ web + WebSocket
server/game.js    trạng thái quán, bàn, luật cờ (chess.js)
public/index.html giao diện
public/js/world.js  cảnh vườn, bàn ghế, nhân vật
public/js/board.js  quân cờ 3D, đánh dấu ô
public/js/main.js   kết nối, điều khiển, camera
test/             kiểm thử
```

Mọi trạng thái nằm trong bộ nhớ máy chủ: khởi động lại là quán trống. Đây là bản thử, chưa có tài khoản, xếp hạng hay cờ tướng.
