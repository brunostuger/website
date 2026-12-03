// Cloudflare serves this site's files with no code at all. But it always sends a whole
// file, and audio players ask for one piece at a time ("send bytes 0 to 1"), to start
// playing fast and to jump ahead. Safari on iPhones won't play audio without that.
// So requests for files in /audio/ come here first (see wrangler.jsonc), and this code
// sends back only the piece that was asked for.

export default {
  async fetch(request, env) {
    // Get the whole file from the site's files.
    const ask = new Headers(request.headers);
    ask.delete("Range");
    const file = await env.ASSETS.fetch(new Request(request, { headers: ask }));

    // Tell the player it may ask for pieces.
    const headers = new Headers(file.headers);
    headers.set("Accept-Ranges", "bytes");

    // No piece asked for, or no file found: answer as is.
    // A piece looks like "bytes=100-199", "bytes=100-" (to the end) or "bytes=-100" (the last 100).
    const piece = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") || "");
    if (!piece || (piece[1] === "" && piece[2] === "") || file.status !== 200 || request.method !== "GET") {
      return new Response(file.body, { status: file.status, headers });
    }

    const bytes = await file.arrayBuffer();
    const size = bytes.byteLength;
    let start, end;
    if (piece[1] === "") {
      start = Math.max(size - Number(piece[2]), 0);
      end = size - 1;
    } else {
      start = Number(piece[1]);
      end = piece[2] === "" ? size - 1 : Math.min(Number(piece[2]), size - 1);
    }

    // A piece outside the file gets "416 Range Not Satisfiable".
    if (start >= size || start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }

    // Send just that piece: "206 Partial Content".
    headers.delete("Content-Encoding");
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(bytes.slice(start, end + 1), { status: 206, headers });
  },
};
