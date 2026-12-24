// Hỏi tên video qua oEmbed công khai (không cần khoá), tìm bài qua YouTube Data API (cần YOUTUBE_API_KEY).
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

/**
 * Tìm clip nhạc đầu tiên theo tên bài. Google cho 100 lượt tìm mỗi ngày với một khoá,
 * nên cùng một tên thì nhớ kết quả lại.
 */
export function createSearch({ key = process.env.YOUTUBE_API_KEY, fetchFn = fetch, keep = 500 } = {}) {
  const known = new Map();
  return async (query) => {
    if (!key) throw fail('Tìm theo tên chưa được bật. Bạn dán link YouTube nhé.');
    const id = query.toLowerCase();
    if (known.has(id)) return known.get(id);
    const params = new URLSearchParams({
      part: 'snippet', type: 'video', videoCategoryId: '10', videoEmbeddable: 'true', videoSyndicated: 'true',
      order: 'relevance', maxResults: '1', regionCode: 'VN', relevanceLanguage: 'vi', fields: 'items(id/videoId)', q: query,
    });
    let res;
    try {
      res = await fetchFn(`https://www.googleapis.com/youtube/v3/search?${params}`, { headers: { 'x-goog-api-key': key }, signal: AbortSignal.timeout(6000) });
    } catch { throw fail('YouTube chưa trả lời, bạn thử lại nhé.'); }
    if (!res.ok) {
      const why = await res.json().catch(() => null);
      console.error('Tìm bài lỗi', res.status, why?.error?.errors?.[0]?.reason ?? '');
      throw fail(res.status === 403 || res.status === 429 ? 'Hôm nay đã hết lượt tìm theo tên. Bạn dán link YouTube nhé.' : 'Chưa tìm được bài, bạn dán link YouTube nhé.');
    }
    const videoId = (await res.json()).items?.[0]?.id?.videoId;
    if (!videoId) throw fail('Không tìm thấy bài nào tên này. Bạn thử thêm tên ca sĩ nhé.');
    if (known.size >= keep) known.delete(known.keys().next().value);
    known.set(id, videoId);
    return videoId;
  };
}
