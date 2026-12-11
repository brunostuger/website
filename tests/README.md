# Tests

Two test files that run on any computer with Node.js:

```bash
node --test tests/
```

- `worker.test.mjs` checks `worker.js`, the code that sends the call recording in pieces. It uses a pretend file store instead of Cloudflare. It covers each kind of piece a player can ask for, pieces that don't fit the file, and what happens when the recording changed since the player started (`If-Range`).
- `page.test.mjs` checks the pages themselves: every picture and file `index.html` and `404.html` point to exists, every id on the home page is used once, every heading a card is named after can be found, and every picture has alt text.
