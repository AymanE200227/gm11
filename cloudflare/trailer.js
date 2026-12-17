// Static assets returned the entire WebM for Range requests. Expose a seekable
// response for this file only. Keep the normal playback path streaming.
export async function trailerResponse(request, assets) {
  const range = request.method === 'GET' && request.headers.get('Range');
  const source = await assets.fetch(request);
  if (source.status !== 200) return source;
  const headers = new Headers(source.headers);
  headers.set('Accept-Ranges', 'bytes');
  const validator = request.headers.get('If-Range');
  if (!range || (validator && validator !== headers.get('ETag') && validator !== headers.get('Last-Modified'))) {
    return new Response(source.body, { headers });
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  let size = Number(headers.get('Content-Length'));
  let blob;
  if (!size) {
    blob = await source.blob();
    size = blob.size;
  }
  const start = match?.[1] ? Number(match[1]) : Math.max(0, size - Number(match?.[2]));
  const end = match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (!Number.isSafeInteger(start) || start > end || start >= size) {
    if (!blob) await source.body.cancel();
    return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  const body = !blob && start === 0 && end === size - 1
    ? source.body : (blob || await source.blob()).slice(start, end + 1, 'video/webm');
  return new Response(body, { status: 206, headers });
}
