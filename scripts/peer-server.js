// Máy chủ bắt cặp PeerJS chạy trên máy, để thử khi không có mạng.
// Dùng kèm: http://localhost:3000/?peer=localhost:9000
import { PeerServer } from 'peer';
PeerServer({ port: 9000, path: '/', host: process.env.HOST || '0.0.0.0' }, () => console.log('Máy chủ PeerJS ở cổng 9000'));
