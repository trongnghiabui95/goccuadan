# goccuadan: vũ trường online

Trang chủ là một vũ trường chung: vào chọn tên, giới tính, kiểu nhân vật, rồi cùng nhảy và nghe nhạc YouTube.

- **Màn chiếu**: trình phát YouTube chính thức, cả phòng xem cùng một đoạn. Máy tính và điện thoại dọc: video nằm trên màn chiếu trong sàn; điện thoại nằm ngang: video ở khung riêng phía trên vì không đủ chỗ. Ai bị lệch (quảng cáo, mạng chậm) sẽ được tua cho khớp khi video chính chạy lại.
- **Đăng ký bài hát**: nhập tên bài (lấy clip nhạc đầu tiên trên YouTube) hoặc dán link, phát theo thứ tự, mỗi người chờ tối đa 3 bài, không trùng bài.
- **Vote bỏ bài**: quá nửa số người trong phòng thì sang bài. Người đăng ký tự rút được bài của mình.
- **Sân khấu**: xin lên theo lượt, mỗi lượt 60 giây. Không ai chờ thì được nhảy tiếp.
- **12 nhân vật người thật** (6 nữ, 6 nam) và **10 điệu nhảy** ghi từ người thật, bấm lên sàn để đi lại, chat có bong bóng trên đầu.
- **Cá lia thia ánh sáng**: chưa có nhạc thì bơi trước màn chiếu cực quang, có video thì lượn trên đầu khán giả. Đập theo nhịp đèn (YouTube không cho đọc âm thanh), bung sáng khi có người tung kỹ năng hay có combo.
- **6 kỹ năng nhảy** (xoay vòng, bật nhảy, lộn nhào, lướt lùi, giơ tay, sóng tay): bấm nút hoặc phím 1-6. Mỗi chiêu có hiệu ứng riêng quanh người nhảy và hồi riêng 4-10 giây, nút đếm ngược từng giây. Từ 3 người cùng tung trong 4 giây thì thành combo, đèn cả phòng bừng lên.
- Tối đa 60 người. Các con số nằm ở `LIMITS` trong `server/club.js`.

Quảng cáo: video chạy trên máy từng người, theo tài khoản YouTube của chính họ. Trang không chặn quảng cáo và không dùng chung tài khoản. Theo [quy định của YouTube](https://developers.google.com/youtube/terms/required-minimum-functionality), không đặt gì đè lên trình phát và không thu nhỏ dưới 200x200 px.

Mọi thứ trong phòng nằm trong bộ nhớ máy chủ: khởi động lại hoặc deploy là hàng chờ và chat mất.

| Chỗ | Việc |
| --- | --- |
| `server/club.js` | Luật của phòng, không dính tới mạng |
| `server/index.js` | Trang web và WebSocket `/ws` |
| `server/youtube.js` | Lấy tên video qua oEmbed, tìm bài theo tên qua YouTube Data API |
| `public/js/room.js`, `scene.js` | Căn phòng 3D, máy quay, màn chiếu (Three.js) |
| `public/js/dancer.js` | Nhân vật và điệu nhảy |
| `public/js/skills.js` | Bảng kỹ năng, số giây hồi chiêu (máy chủ cũng dùng) |
| `public/js/fx.js` | Hiệu ứng quanh người tung kỹ năng |
| `public/js/fish.js` | Cá ánh sáng, cực quang và mặt biển trên màn chiếu |
| `public/nguoi/` | Mô hình, ảnh, điệu nhảy đã nén (`-s` là ảnh nhỏ cho điện thoại, `-x` là bản nhẹ cho người đứng xa) |
| `scripts/nhan-vat/` | Script Blender tạo ra `public/nguoi/` từ bộ gốc |
| `public/js/player.js` | Trình phát YouTube và khớp giờ |
| `public/js/main.js` | Giao diện và kết nối |

Nhân vật và điệu nhảy lấy từ [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), giấy phép MIT, xem `public/nguoi/LICENSE.md`. Mỗi người và mỗi điệu chỉ tải về khi trong phòng có người dùng.

## Bật tìm bài theo tên

1. Vào [Google Cloud Console](https://console.cloud.google.com/apis/library/youtube.googleapis.com), tạo project, bật **YouTube Data API v3**.
2. Vào **Credentials → Create credentials → API key**, giới hạn khoá chỉ dùng cho YouTube Data API v3.
3. Trên Render mở service → **Environment**, thêm biến `YOUTUBE_API_KEY`.

Google cho [100 lượt tìm mỗi ngày](https://developers.google.com/youtube/v3/determine_quota_cost); tên đã tìm rồi không tốn thêm lượt. Không đưa khoá vào mã nguồn. Thiếu khoá thì vẫn dán link được.

## Cờ Tướng Hồ Sen

`public/co-tuong/`: cờ tướng 3D, đánh với máy (4 độ khó), hai người một máy, hoặc online. Tạo phòng rồi gửi link `/co-tuong/#MÃ`; người thứ ba trở đi vào xem.

- `js/luat.js`: luật cờ, trang và máy chủ dùng chung. Hết nước đi là thua, chiếu dai lặp thế ba lần xử thua, 60 nước mỗi bên không ăn quân thì hoà.
- `js/may.js`: máy chơi, chạy trong Web Worker. `js/quan.js`: nạp mô hình và cử động nhân vật. `js/danh.js`: đòn đánh. `js/canh.js`: khung cảnh, máy quay.
- `mau/`: mô hình và chất liệu, dựng bằng `scripts/co-tuong/dung.py` (Python + `bpy`) và `scripts/co-tuong/vat_lieu.py`. Đừng sửa tay, chạy lại script. Thân người lấy từ `public/nguoi/nam4-x.glb` (Microsoft Rocketbox, giấy phép MIT), giáp, mũ, vũ khí, thú và xe tự dựng.
- `server/co-tuong.js`: phòng online qua WebSocket `/co-tuong/ws`. Phòng nằm trong bộ nhớ, khởi động lại là mất. Rớt mạng quá 90 giây giữa ván thì xử thua.

## Ba game chơi một mình

Vào từ góc trên của màn hình chọn nhân vật, tiến trình lưu trong trình duyệt:

- `public/nha-hang-vui-vai/`: Nhà Hàng Vui Vãi
- `public/nuoi-ca/`: Bể Cá Vui Vãi
- `public/vuon-thu/`: Vườn Thú Vui Vãi

### Nhà Hàng Vui Vãi (bản thử)

Game quản lý nhà hàng 3D chơi một mình trên trình duyệt, kiểu isometric hoạt hình có viền.

- Cửa hàng chia 5 nhóm có ảnh xem trước: Bàn ghế, Bếp (bếp xịn nấu nhanh hơn), Trang trí, Treo tường, Tường & sàn. Hơn 40 món, đặt, dời, xoay, bán lại.
- Khách chibi tự vào tìm ghế, gọi món, chờ (có thanh kiên nhẫn), ăn, trả tiền và tiền boa.
- Bồi bàn, đầu bếp, người dọn dẹp tự nhận việc.
- Vườn rau trước quán: gieo hạt (rau, hành, đậu xanh, gạo, cà phê), cây lớn theo thời gian thật, chạm để thu hoạch.
- Quà mỗi ngày khi mở game.
- Đầu bếp khuấy nồi có lửa, nhân viên rảnh thì đi lại, khách ăn có động tác và hiện tim khi vui.
- Khách có nét mặt thay đổi: vui, nhai khi ăn, lo lắng đổ mồ hôi khi chờ lâu, giận khi bỏ về, kèm biểu tượng nổi trên đầu.
- Mỗi món có mô hình riêng (bánh mì, chè, cà phê sữa đá, gỏi cuốn, cơm tấm, bánh xèo, bún chả, phở), món nóng có hơi bốc lên, ăn xong còn vụn trên đĩa.
- Khách đa dạng: váy, kính, túi xách, giày nhiều màu, bóng dưới chân; lấp lánh khi nhận tiền.
- Cảnh phố quanh quán: dãy nhà phố có mái hiên và bảng hiệu, xe hơi và xe máy chạy trên đường, người đi bộ dắt chó, xe bánh mì, trạm xe buýt, ao vịt, sân chơi, bướm bay, công viên bên kia đường, bóng mây trôi, đàn chim bay, nước ao gợn sóng, cỏ đung đưa.
- Ngày và đêm: trời chuyển hoàng hôn rồi tối, đèn đường, cửa sổ và trong quán sáng lên (nút mặt trời/mặt trăng để chọn tự đổi, luôn ngày, luôn đêm). Hậu kỳ: khử răng cưa, đèn phát sáng, chỉnh màu; máy yếu tự giảm chất lượng.
- Mua nguyên liệu ở Chợ để mở và nâng cấp 8 món Việt, lên cấp, mở rộng quán từ 8 lên 12 ô.
- Có nhạc nền và tiếng hiệu ứng tự tổng hợp bằng Web Audio (nút bật tắt ở góc trên).
- Giao diện: thanh nút có biểu tượng, các bảng Thực đơn, Chợ, Nhân viên, Gieo hạt dạng thẻ có ảnh 3D; bảng Mở rộng có hình minh hoạ và ô thống kê.
- Cổng vào có vòm đỏ, bảng "Mời vào", đèn lồng; dây đèn nhiều màu dọc hàng rào và mép tường; bảng thực đơn đứng.
- Tiến trình tự lưu trong trình duyệt (localStorage), mỗi máy và mỗi trình duyệt một quán riêng.

Toàn bộ game nằm trong một file: `public/nha-hang-vui-vai/index.html` (Three.js tải từ CDN jsDelivr).

### Vườn Thú Vui Vãi (bản thử)

Game vườn thú 3D để treo máy cho vui: lát đường, quây chuồng theo 4 môi trường sống, thả 28 loài thú, trồng cây, mở quán, dựng 6 trò chơi (vòng quay, đu quay ngựa gỗ, thuyền thiên nga, tàu hoả chạy quanh vườn, sân khấu, nhà nhún), đón 8 kiểu khách, làm 31 nhiệm vụ. Nhân viên tự lo cho thú ăn và dọn chuồng, đi vắng vườn vẫn để dành xu (tối đa 8 giờ mỗi lần), thú con đôi khi có màu lông hiếm. Nút Ngắm vườn cho máy quay tự đi quanh vườn. Trước cổng có sân, quầy vé và bãi xe càng đông khách càng nhiều xe; quanh vườn là rừng và đồng hoa (`js/outside.js`). Mỗi tối có pháo hoa, có nhạc nền tắt được trong phần quản lý. Có ngày đêm, đèn đường, sổ tay động vật, bản đồ nhỏ. Chơi bằng chuột hoặc cảm ứng.

| Chỗ | Việc |
| --- | --- |
| `public/vuon-thu/js/data.js` | Giá tiền, loài thú, món đồ, nhiệm vụ, lời khách nói |
| `public/vuon-thu/js/sim.js` | Luật chơi, không dính tới hình |
| `public/vuon-thu/js/world.js`, `props.js`, `ground.js`, `light.js`, `creatures.js` | Cảnh 3D, đồ đạc, mặt đất, đèn, thú và người |
| `public/vuon-thu/js/main.js`, `ui.js`, `sound.js` | Thao tác, giao diện, âm thanh tự tổng hợp |
| `public/vuon-thu/thu/` | Mô hình thú và người, tạo bằng `node scripts/vuon-thu/nan-thu.js` |
| `public/vuon-thu/cay/` | Cây, bụi, đá, tạo bằng `scripts/vuon-thu/cay.py` |

Thú và người tự dựng bằng code. Cây, bụi và đá lấy từ Stylized Nature MegaKit của [Quaternius](https://quaternius.com), giấy phép CC0.

## Chạy trên máy

Cần Node.js 20 trở lên.

```bash
npm install
npm start
```

Mở http://localhost:3000. Mở thêm tab ẩn danh để thử nhiều người. Vũ trường cần máy chủ Node, không mở thẳng file HTML được.

Chạy kiểm thử: `npm test`.

## Đưa lên mạng miễn phí: Render

1. Đăng nhập https://dashboard.render.com bằng GitHub.
2. Bấm **New → Web Service**, chọn repo `goccuadan`.
3. Điền: **Branch** là nhánh chứa code, **Language** `Node`, **Build Command** `npm ci`, **Start Command** `npm start`, **Instance Type** `Free`.
4. Bấm **Deploy Web Service**.

Cách khác: **New → Blueprint**, chọn repo, Render tự đọc file `render.yaml`.

Mỗi lần đẩy code mới lên nhánh đó, Render tự deploy lại. Gói Free ngủ sau 15 phút không có ai vào; người vào đầu tiên chờ khoảng 1 phút.

Đường dẫn cũ `/quan-may-vui/` tự chuyển về `/nha-hang-vui-vai/`. Quán đã lưu vẫn còn vì cùng tên miền.

## GitHub Pages

GitHub Pages chỉ chạy được trang tĩnh nên chỉ chơi được Nhà Hàng Vui Vãi và Bể Cá Vui Vãi. Vũ trường và Vườn Thú Vui Vãi cần máy chủ, hãy dùng Render.
