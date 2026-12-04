// Tests for worker.js, the code that sends the call recording in pieces.
// They use a pretend file store instead of Cloudflare, so they run on any computer:
//   node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

// A pretend 10-byte "recording" (bytes 0 to 9) and a fake Cloudflare file store.
const FILE = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
const ETAG = '"v1"';

function store({ status = 200 } = {}) {
  const asked = [];
  return {
    asked,
    ASSETS: {
      async fetch(request) {
        asked.push(request);
        if (status !== 200) return new Response("not here", { status });
        const body = request.method === "HEAD" ? null : FILE;
        return new Response(body, { status: 200, headers: { ETag: ETAG, "Content-Type": "audio/mpeg" } });
      },
    },
  };
}

async function ask(headers = {}, { method = "GET", status } = {}) {
  const env = store({ status });
  const response = await worker.fetch(new Request("https://brunostuger.com/audio/call.mp3", { method, headers }), env);
  const bytes = method === "HEAD" ? [] : [...new Uint8Array(await response.arrayBuffer())];
  return { response, bytes, asked: env.asked };
}

test("no Range: the whole file, with a note that pieces are allowed", async () => {
  const { response, bytes } = await ask();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Accept-Ranges"), "bytes");
  assert.deepEqual(bytes, [...FILE]);
});

test("a piece from the start: bytes=0-1", async () => {
  const { response, bytes } = await ask({ Range: "bytes=0-1" });
  assert.equal(response.status, 206);
  assert.deepEqual(bytes, [0, 1]);
  assert.equal(response.headers.get("Content-Range"), "bytes 0-1/10");
  assert.equal(response.headers.get("Content-Length"), "2");
});

test("a piece to the end: bytes=7-", async () => {
  const { response, bytes } = await ask({ Range: "bytes=7-" });
  assert.equal(response.status, 206);
  assert.deepEqual(bytes, [7, 8, 9]);
  assert.equal(response.headers.get("Content-Range"), "bytes 7-9/10");
});

test("the last bytes: bytes=-3", async () => {
  const { response, bytes } = await ask({ Range: "bytes=-3" });
  assert.equal(response.status, 206);
  assert.deepEqual(bytes, [7, 8, 9]);
});

test("asking past the end stops at the last byte: bytes=8-999", async () => {
  const { bytes } = await ask({ Range: "bytes=8-999" });
  assert.deepEqual(bytes, [8, 9]);
});

test("a piece that starts past the end, or zero last bytes, gets 416", async () => {
  for (const range of ["bytes=10-", "bytes=99999999999999999999-", "bytes=-0"]) {
    const { response } = await ask({ Range: range });
    assert.equal(response.status, 416, range);
    assert.equal(response.headers.get("Content-Range"), "bytes */10", range);
  }
});

test("a backwards piece (bytes=5-3) is ignored: the whole file", async () => {
  const { response, bytes } = await ask({ Range: "bytes=5-3" });
  assert.equal(response.status, 200);
  assert.deepEqual(bytes, [...FILE]);
});

test("Range forms this code doesn't handle get the whole file", async () => {
  for (const range of ["bytes=0-1,4-5", "bytes= 0-1", "Bytes=0-1", "bytes=-", "items=0-1"]) {
    const { response, bytes } = await ask({ Range: range });
    assert.equal(response.status, 200, range);
    assert.deepEqual(bytes, [...FILE], range);
  }
});

test("If-Range with the same fingerprint: the piece", async () => {
  const { response, bytes } = await ask({ Range: "bytes=0-1", "If-Range": ETAG });
  assert.equal(response.status, 206);
  assert.deepEqual(bytes, [0, 1]);
});

test("If-Range with an old or weak fingerprint, or a date: the whole new file", async () => {
  for (const tag of ['"v0"', 'W/"v1"', "Wed, 02 Dec 2026 10:00:00 GMT"]) {
    const { response, bytes } = await ask({ Range: "bytes=0-1", "If-Range": tag });
    assert.equal(response.status, 200, tag);
    assert.deepEqual(bytes, [...FILE], tag);
  }
});

test("the file store never sees Range or If-Range", async () => {
  const { asked } = await ask({ Range: "bytes=0-1", "If-Range": ETAG, Accept: "audio/*" });
  assert.equal(asked.length, 1);
  assert.equal(asked[0].headers.get("Range"), null);
  assert.equal(asked[0].headers.get("If-Range"), null);
  assert.equal(asked[0].headers.get("Accept"), "audio/*");
});

test("HEAD requests and missing files pass through unchanged", async () => {
  const head = await ask({ Range: "bytes=0-1" }, { method: "HEAD" });
  assert.equal(head.response.status, 200);
  const missing = await ask({ Range: "bytes=0-1" }, { status: 404 });
  assert.equal(missing.response.status, 404);
  assert.equal(missing.response.headers.get("Content-Range"), null);
});
