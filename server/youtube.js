// Hỏi tên video qua oEmbed công khai của YouTube (không cần khoá API).
const fail = (userMessage) => Object.assign(new Error(userMessage), { userMessage });

export async function lookupVideo(videoId, fetchFn = fetch) {
  const link = `https://www.youtube.com/watch?v=${videoId}`;
  let res;
  try {
    res = await fetchFn(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(link)}`, { signal: AbortSignal.timeout(6000) });
  } catch {
    return { title: '' };   // YouTube không trả lời: vẫn nhận bài, trình phát sẽ báo lỗi nếu hỏng
  }
  if (res.status === 401 || res.status === 403) throw fail('Chủ video không cho phát trên web khác. Bạn chọn bản khác nhé.');
  if (res.status === 400 || res.status === 404) throw fail('Không tìm thấy video này, có thể đã bị xoá hoặc để riêng tư.');
  if (!res.ok) return { title: '' };
  const data = await res.json().catch(() => ({}));
  return { title: typeof data.title === 'string' ? data.title : '' };
}
