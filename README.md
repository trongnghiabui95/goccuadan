# Góc Cờ – quán cờ vua 3D online (bản thử)

Một khu vườn cờ nhỏ chạy trên trình duyệt: dạo quanh, chọn bàn, ngồi xuống và đánh cờ vua với người khác theo thời gian thực.

- **Cảnh 3D:** Three.js, toàn bộ dựng bằng hình khối đơn giản (không cần tải mô hình ngoài).
- **Luật cờ:** chess.js. Máy chủ kiểm tra mọi nước đi, nên không gian lận được từ trình duyệt.
- **Chơi online:** kết nối ngang hàng (WebRTC) bằng PeerJS. Không cần máy chủ riêng: trình duyệt của người **mở quán** giữ trạng thái quán và kiểm tra nước đi, bạn bè vào bằng link mời có mã quán. Máy chủ bắt cặp dùng dịch vụ miễn phí `0.peerjs.com`.

Vì vậy cả game là một trang tĩnh, đưa lên **GitHub Pages** miễn phí bằng GitHub Actions.

## Chạy trên máy

Cần Node.js 20 trở lên.

```bash
npm install
npm start
```

Mở http://localhost:3000, bấm **Mở quán mới**, rồi bấm nút **Mã quán · Mời bạn** ở góc trên để lấy link mời. Mở link đó ở tab khác (hoặc gửi cho bạn bè) để vào cùng quán.

Thử khi không có Internet: chạy thêm `npm run peer` (máy chủ bắt cặp trên máy) và mở `http://localhost:3000/?peer=localhost:9000`.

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

## Đưa lên mạng miễn phí (GitHub Pages)

Repo đã có sẵn workflow `.github/workflows/pages.yml`: mỗi lần đẩy code lên, GitHub Actions chạy kiểm thử, dựng thư mục `_site` và đưa lên GitHub Pages.

Bật một lần: vào **Settings → Pages → Build and deployment → Source** chọn **GitHub Actions**. Sau đó vào tab **Actions**, chạy lại workflow "Deploy GitHub Pages" nếu lần đầu bị lỗi. Link chơi có dạng `https://<tên-github>.github.io/goccuadan/`.

Giới hạn của cách nối trực tiếp: một số mạng (4G của vài nhà mạng, mạng công ty) chặn WebRTC nên có người không vào được. Khi đó cần một máy chủ thật, ví dụ Cloudflare Workers + Durable Objects (có gói miễn phí).

## Cấu trúc

```
public/index.html   giao diện
public/js/cafe.js   trạng thái quán, bàn, luật cờ (chess.js)
public/js/hub.js    điều phối tin nhắn, chạy ở máy chủ quán
public/js/net.js    kết nối PeerJS: mở quán / vào quán
public/js/world.js  cảnh vườn, bàn ghế, nhân vật
public/js/board.js  quân cờ 3D, đánh dấu ô
public/js/main.js   kết nối, điều khiển, camera
server/index.js     máy chủ thử trên máy (chỉ phục vụ trang tĩnh)
scripts/            dựng _site cho Pages, máy chủ PeerJS thử
test/               kiểm thử
```

Mọi trạng thái nằm trong trình duyệt của chủ quán: đóng trang là quán trống. Đây là bản thử, chưa có tài khoản, xếp hạng hay cờ tướng.
