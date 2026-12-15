# Seksan Eiadkaew: profile site

Static site, no build step. Open it through a web server, for example:

```bash
python3 -m http.server 8765 --directory website
```

The 3D scenes use three.js from the jsDelivr CDN, so they need a web server and an internet connection.
Opened straight from disk (`file://`) or without WebGL, the pages fall back to the older 2D canvas animations.

## Files

- `index.html`: home page, in this order: intro, education and experience, research areas, projects, publications (one figure from each paper), awards, contact
- `work.html?id=<id>`: one page per publication: the key figure beside the title, the 3D scene with its step-by-step walkthrough, then a result figure next to the key numbers
- `assets/js/data.js`: **all content** except the walkthroughs: profile links, publications (with `figs`), research areas, projects, timeline, awards
- `assets/js/3d/scenes.js`: one 3D scene per publication. Its `steps` list holds the walkthrough (title, text, and which part of the scene the camera frames)
- `assets/js/3d/kit.js`: building blocks (rooms, furniture, people, radars, drones, buildings, beams, point clouds)
- `assets/js/3d/engine.js`: live stage with drag to rotate, glass labels, camera moves between walkthrough steps
- `assets/js/viz.js`: 2D fallback animations
- `assets/fig/`: two figures per paper, taken from the papers (figures no longer used are in `../fig-unused/`)
- `assets/css/style.css`: theme (glass UI in white, gray and black; figures and scenes in color)

## Common edits

- Add Google Scholar / ORCID / LinkedIn / GitHub: fill `PROFILE.links` in `data.js`.
- Add a paper: add an object to `PUBS` in `data.js` and set `viz` to one of the existing scenes
  (`ghost`, `boundary`, `classify`, `har`, `heart`, `ris`, `periodic`, `zone`, `spectro`, `chirp`).
  Put its figures in `assets/fig/` and list them in `figs`, at most two: the first is the key figure
  (list thumbnail and top of the paper page), the second sits next to the key numbers.
  Set `publisher` (`IEEE` or `AGU`). Each figure gets a credit line on its own: "© year IEEE" or
  "© year American Geophysical Union" once `doi` is filled in, "From the authors' manuscript" before that.
- Put a paper under a research area: add its `id` to `papers` in `AREAS`.

## Figures from the papers

IEEE and AGU both let authors reuse their own figures with credit to the source; IEEE also lets
authors post the accepted version of a paper on a personal site. The site keeps a credit line under
every figure and a "© IEEE / © AGU" tag on every list thumbnail. Keep it that way, and prefer the
original figure files from your own drafts over images cut out of the publisher's PDF.

## Live site

Hosted for free on GitHub Pages: https://seksan-ee.github.io
(repository: https://github.com/SEKSAN-EE/seksan-ee.github.io, public).

Only this `website` folder is in the repository. Never copy the paper PDFs or anything else from
`Seksan-Profile` into it, because everything in the repository is public.

To publish a change, run these from this folder; the site updates about a minute later:

```bash
git add -A
git commit -m "Update site"
git push
```
