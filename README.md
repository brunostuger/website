# Bruno Stuger, portfolio site

Live at **[brunostuger.com](https://brunostuger.com)**.

This is the code for my portfolio site. I'm a solutions engineer in Mexico City. I sell with live demos and build AI phone agents, API integrations and automations. The site shows that work, with drawings that play each workflow step by step and a real test call to the AI phone dispatcher I built for towing companies. You can also call a live demo of that dispatcher, for a made-up towing company, at [brunostuger.com/voice](https://brunostuger.com/voice).

I built it with the help of Claude Code, Anthropic's coding tool. I decided what the site says and how it looks, Claude Code helped write the code, and I can explain every part of it.

## How it's built

- Plain HTML, CSS and JavaScript. No framework and no build step: the files in this folder are the site.
- The HTML, CSS and JavaScript come to about 35 KB compressed (Brotli). Fonts are served from the site itself. The only outside file is Cloudflare's visitor counter (Web Analytics), which uses no cookies.
- All the motion is hand-written, with no animation library: canvas for the moving backgrounds, CSS and a little JavaScript for the rest.
- If a visitor's device is set to "reduce motion", the animations turn off and every drawing shows its finished picture. The call player then shows the whole call as one still wave instead of scrolling it.
- The call player loads the 0.8 MB recording only when someone presses play.

## How it's hosted

- Cloudflare Workers serves the files from its network. `www.brunostuger.com` forwards to `brunostuger.com`, and every visit uses https.
- A git hook on my computer uploads the site with Wrangler, Cloudflare's command-line tool, every time I push to GitHub. Each version on Cloudflare is labeled with the commit it came from. Before uploading, the hook checks that GitHub has nothing newer, that `worker.js` and `wrangler.jsonc` are the versions I reviewed, and that there are only plain files (no links to other files, no secret files). A practice push (`git push --dry-run`) uploads nothing.
- [brunostuger.com/voice](https://brunostuger.com/voice), the live demo of the AI dispatcher, is a separate project with its own Worker and its own repo, [voice-agent](https://github.com/brunostuger/voice-agent). Cloudflare sends every address that starts with `/voice` there and everything else here.
- There's one small piece of server code, `worker.js`. Cloudflare's file hosting always sends whole files, but audio players ask for one piece at a time, and Safari on iPhones won't play audio without that. So requests for the call recording go through `worker.js`, which sends just the piece asked for.

## What's in here

| File or folder | What it does |
| --- | --- |
| `index.html` | All the words and the page structure |
| `404.html` | The page anyone sees if they type an address that isn't on the site |
| `style.css` | Colors, layout and motion |
| `script.js` | The step-by-step drawings, the call player, the moving backgrounds and the scroll motion |
| `audio/` | A test call to my AI phone dispatcher (the client's company name is beeped out) and the wave data the player draws |
| `tools/make-call-wave.py` | Python script that measures how loud the call is 20 times a second and saves the wave data |
| `tools/share-image.html` | The page that makes the preview picture for shared links, using the site's own moving background |
| `img/` | My photo and logo, the preview picture for shared links, service logos and small icons |
| `favicon.ico`, `apple-touch-icon.png` | The site's icon in browser tabs and on phone home screens |
| `fonts/` | IBM Plex Sans and IBM Plex Mono |
| `bruno-stuger-resume.pdf` | My resume |
| `worker.js` | Sends the call recording in pieces, so it plays on iPhones and you can jump ahead |
| `wrangler.jsonc` | Cloudflare settings: the site's name, its web addresses, and which requests go to `worker.js` |
| `tests/` | Tests for `worker.js` and for the pages' links, pictures and headings, that run on any computer with Node.js |
| `.assetsignore` | Files that stay off the live site, like the READMEs, the tools and the tests |
| `.gitignore` | Files git never saves, like secret files and Mac folder settings |

Each folder has its own short README that explains its files.

## Run it on your computer

Any static file server works. With Node.js installed, run this inside the folder:

```bash
npx http-server -a 127.0.0.1 -p 4324 -c-1
```

Then open http://localhost:4324. The tests run with `node --test tests/`.

## Credits

- Fonts: IBM Plex by IBM, under the SIL Open Font License 1.1.
- Company names and logos belong to their owners. Showing them doesn't mean those companies endorse this site.
- The stats and results presented are real. Company names in the drawings are made up to protect my clients.
