# Góc Cờ – quán cờ vua 3D online (bản thử)

Một khu vườn cờ nhỏ chạy trên trình duyệt: dạo quanh, chọn bàn, ngồi xuống và đánh cờ vua với người khác theo thời gian thực.

- **Cảnh 3D:** Three.js, toàn bộ dựng bằng hình khối đơn giản (không cần tải mô hình ngoài).
- **Luật cờ:** chess.js. Máy chủ kiểm tra mọi nước đi, nên không gian lận được từ trình duyệt.
- **Chơi online**, hai chế độ, game tự nhận biết:
  - **Có máy chủ** (Render hoặc chạy trên máy): Node.js + WebSocket, mọi người vào chung một quán. Máy chủ kiểm tra mọi nước đi.
  - **Không có máy chủ** (GitHub Pages): nối trực tiếp WebRTC bằng PeerJS. Một người bấm "Mở quán mới" và giữ trang mở, bạn bè vào bằng link mời có mã quán.

## Chạy trên máy

Cần Node.js 20 trở lên.

```bash
npm install
npm start
```

Mở http://localhost:3000, bấm **Vào quán**. Mở thêm một tab (hoặc cửa sổ ẩn danh) với tên khác để thử hai người chơi. Người cùng mạng Wi-Fi vào bằng `http://<IP-máy-bạn>:3000`.

Chạy kiểm thử: `npm test`.

## Cách chơi

| Việc | Cách làm |
|---|---|
| Đi lại | W A S D hoặc phím mũi tên (giữ Shift để chạy), hoặc chạm/bấm vào sàn |
| Xoay góc nhìn | Kéo chuột trên màn hình, lăn chuột để phóng to/thu nhỏ |
| Mời bạn | Bấm "Mã quán · Mời bạn" để sao chép/chia sẻ link, hoặc đọc mã quán để bạn nhập |
| Ngồi | Bấm vào ghế. Ghế sáng màu cầm quân Trắng, ghế sẫm màu cầm quân Đen |
| Đánh cờ | Khi đủ 2 người, ván tự bắt đầu. Bấm quân rồi bấm ô muốn đi (chấm tròn là ô đi được) |
| Khác | Nhìn từ trên, Xin thua (bấm 2 lần), Ván mới (đổi màu quân), Đứng dậy. Enter để trò chuyện |

Rời bàn hoặc mất kết nối giữa ván thì đối thủ được tính thắng. **Người mở quán phải giữ trang mở**: đóng trang là quán đóng với mọi người.

## Đưa lên mạng miễn phí: Render (khuyên dùng)

1. Đăng nhập https://dashboard.render.com bằng GitHub.
2. Bấm **New → Web Service**, chọn repo `goccuadan` (lần đầu cần bấm cấp quyền cho Render đọc repo).
3. Điền: **Branch** là nhánh chứa code, **Language** `Node`, **Build Command** `npm ci`, **Start Command** `npm start`, **Instance Type** `Free`.
4. Bấm **Deploy Web Service**. Khoảng 2–3 phút sau có link dạng `https://goccuadan-xxxx.onrender.com`.

Cách khác: **New → Blueprint**, chọn repo, Render tự đọc file `render.yaml`.

Mỗi lần đẩy code mới lên nhánh đó, Render tự deploy lại. Gói Free ngủ sau 15 phút không có ai vào; người vào đầu tiên chờ khoảng 1 phút. Muốn không ngủ thì nâng lên gói trả phí.

## Cách khác: GitHub Pages (không cần máy chủ)

Repo có sẵn workflow `.github/workflows/pages.yml` để dựng trang tĩnh `_site` và đưa lên GitHub Pages. Trang này dùng chế độ nối trực tiếp (PeerJS).

Bật một lần: vào **Settings → Pages → Build and deployment → Source** chọn **GitHub Actions**. Sau đó vào tab **Actions**, chọn "Deploy GitHub Pages" → **Run workflow**. Link chơi có dạng `https://<tên-github>.github.io/goccuadan/`.

Giới hạn của cách nối trực tiếp: một số mạng (4G của vài nhà mạng, mạng công ty) chặn WebRTC nên có người không vào được. Khi đó dùng Render như trên.

Thử chế độ nối trực tiếp trên máy: chạy `npm run peer` song song với `npm start`, rồi mở `http://localhost:3000/?peer=localhost:9000` (có `?peer=` thì trang bỏ qua máy chủ và dùng PeerJS).

## Cấu trúc

```
public/index.html   giao diện
public/js/cafe.js   trạng thái quán, bàn, luật cờ (chess.js)
public/js/hub.js    điều phối tin nhắn, chạy ở máy chủ quán
public/js/net.js    kết nối PeerJS: mở quán / vào quán
public/js/world.js  cảnh vườn, bàn ghế, nhân vật
public/js/board.js  quân cờ 3D, đánh dấu ô
public/js/main.js   kết nối, điều khiển, camera
server/index.js     máy chủ web + WebSocket (Render)
scripts/            dựng _site cho Pages, máy chủ PeerJS thử
test/               kiểm thử
```

Mọi trạng thái nằm trong bộ nhớ (máy chủ hoặc trình duyệt chủ quán): khởi động lại là quán trống. Đây là bản thử, chưa có tài khoản, xếp hạng hay cờ tướng.

## Nhà Hàng Vui Vãi (game thử, thư mục `public/quan-may-vui/`)

Game quản lý nhà hàng 3D chơi một mình, một file HTML duy nhất (Three.js tải từ CDN). Bày bàn ghế, bếp, đồ trang trí; khách chibi tự vào gọi món; bồi bàn, đầu bếp, người dọn dẹp tự làm việc; mua nguyên liệu ở Chợ để mở và nâng cấp món; lên cấp và mở rộng quán. Lưu tiến trình trong trình duyệt.

Khi chạy `npm start`, mở http://localhost:3000/quan-may-vui/. Có thể mở trực tiếp file `public/quan-may-vui/index.html` trong trình duyệt.
