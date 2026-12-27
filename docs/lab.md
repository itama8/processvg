# The lab

`/lab` is a second copy of the gallery, on the live site, where changes are tried before the gallery has them:
<https://itama8.github.io/processvg/lab>. Nothing links to it and search engines are asked to leave it out, but it is public.

| | Page | Code | Library |
|---|---|---|---|
| The site | `index.html` | `gallery/` | `src/` |
| The lab | `lab/index.html` | `lab/` | `src/`, the same |

A change to `src/` changes both. Keep an experiment in `lab/` until it is agreed on.

```sh
npm run gallery          # then open http://127.0.0.1:8000/lab
npm run check:lab        # works every machine in headless Chromium, with touch
npm run lab diff         # which files differ from the site
npm run lab promote      # makes the site what the lab is
npm run lab reset        # makes the lab what the site is, and drops what was tried there
```

`promote` and `reset` write over files, so commit first. After a promotion, `node scripts/check-lab.mjs ""` checks the site itself.

## What is being tried

- **One stage for a machine** (`lab/machine.mjs`). Views are swapped in place. Dials, parts, isolation and zoom are around the stage, and on a
  phone all of it fits one screen.
- **Dials** (`lab/dial.mjs`, `lab/motion.mjs`). The stage is framed by the whole range of the dial in hand, so a machine keeps its scale and stays in sight.
  Turning the mixer, turning the scraper arms and running the chain are made by the page from the library's views. The library does not have them, and neither does a downloaded SVG.
- **Closer looks**. A `+` marks each place. Zooming in to it by pinch, button or tap brings the finer drawing up in its place.
- **References** (`lab/references.mjs`, `lab/references-page.mjs`). Which pages each machine cites. Pages are cited and never reproduced. A part gets its
  source from the library, and a test fails when a source has no page here.
