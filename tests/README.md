# Tests

Two test files that run on any computer with Node.js:

```bash
node --test tests/
```

- `worker.test.mjs` checks `worker.js`, the code that sends the call recording in pieces. It uses a pretend file store instead of Cloudflare. It covers each kind of piece a player can ask for, pieces that don't fit the file, and what happens when the recording changed since the player started (`If-Range`).
- `page.test.mjs` checks the pages themselves: every picture, font and file that `index.html`, `404.html` and `style.css` point to is really on the live site, with the exact same capital letters (a Mac forgives a wrong capital, the live site doesn't). It also checks that every in-page link and every heading a card or menu is named after can be found, that every id on the home page is used once, that every picture has alt text, and that the dispatcher card links to the live demo.
