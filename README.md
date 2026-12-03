# Bruno Stuger, portfolio site

This is the code for my portfolio site. I'm a solutions engineer in Mexico City. I sell with live demos and build AI phone agents, API integrations and automations. The site shows that work, with drawings that play each workflow step by step and a real test call to the AI phone dispatcher I built for towing companies.

I built it with Claude Code, Anthropic's coding tool. I decided what the site says and how it looks, Claude Code wrote the code with me, and I can explain every part of it.

## How it's built

- Plain HTML, CSS and JavaScript. No framework and no build step: the files in this folder are the site.
- The HTML, CSS and JavaScript come to about 36 KB compressed. Fonts are served from the site itself, so the page asks no other server for anything.
- All the motion is hand-written, with no animation library: canvas for the moving backgrounds, CSS and a little JavaScript for the rest.
- If a visitor's device is set to "reduce motion", the animations turn off and every drawing shows its finished picture. The call player then shows the whole call as one still wave instead of scrolling it.
- The call player loads the 0.8 MB recording only when someone presses play.

## What's in here

| File or folder | What it does |
| --- | --- |
| `index.html` | All the words and the page structure |
| `style.css` | Colors, layout and motion |
| `script.js` | The step-by-step drawings, the call player, the moving backgrounds and the scroll motion |
| `audio/` | A test call to my AI phone dispatcher (the client's company name is beeped out) and the wave data the player draws |
| `tools/make-call-wave.py` | Python script that measures how loud the call is 20 times a second and saves the wave data |
| `img/` | My photo, service logos and small icons |
| `fonts/` | IBM Plex Sans and IBM Plex Mono |
| `bruno-stuger-resume.pdf` | My resume |

## Run it on your computer

Any static file server works. With Node.js installed, run this inside the folder:

```bash
npx http-server -p 4324 -c-1
```

Then open http://localhost:4324.

## Credits

- Fonts: IBM Plex by IBM, under the SIL Open Font License 1.1.
- Company names and logos belong to their owners. Showing them doesn't mean those companies endorse this site.
- The stats and results presented are real. Company names in the drawings are made up to protect my clients.
