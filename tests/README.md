# Tests

`worker.test.mjs` checks `worker.js`, the code that sends the call recording in pieces. It uses a pretend file store instead of Cloudflare, so it runs on any computer with Node.js:

```bash
node --test tests/
```

It covers each kind of piece a player can ask for, pieces that don't fit the file, and what happens when the recording changed since the player started (`If-Range`).
