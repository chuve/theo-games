# Claude Code — Project Instructions

## How the site works

- Static site for Theo: plain HTML, CSS and JS, **no build step**. Each game is one `*.html` file in the repo root,
  with a card in `index.html`. Three.js games load it from jsDelivr through an import map.
- Shared scripts: `speak.js` (voice), `parent-card.js` (👪 card), `cube-solver.js` and `cube-scan.js` (Cube Buddy only).
  `parent-card.js` and `speak.js` are used by many games, so check another game after changing them.
- **Run it:** `python3 -m http.server 8788`, then open `http://localhost:8788/<game>.html`. The voice proxy only
  works on the live site; locally you hear the browser's own voice.
- **Tests:** only Cube Buddy has any: `node scripts/test-cube-solver.js [cubes]` and `node scripts/test-cube-scan.js [cubes]`. Check games in the browser;
  the newer ones have console test hooks such as `__cb` or `__sr` (see `GAME-ROADMAP.md`).

## Deploying

- A push to `master` puts the site live at https://theo-games.chuve.co within a minute or so (`deploy.yml`).
  Changes in `tts-proxy/` deploy separately (`deploy-tts.yml`).
- The live server sends no `Cache-Control`, so browsers may pair a new page with an old shared script. If a page needs
  a changed shared script, raise the number in its tag, e.g. `cube-solver.js?v=2` → `?v=3`.

## Coolify CLI

The `coolify` binary is installed at `/opt/homebrew/opt/coolify-cli/bin/coolify` (also on PATH as `coolify`).

Use the Bash tool to run it directly. Always prefer `--format json` for output you need to parse.

### Reference docs

Coolify CLI docs are kept in `~/.claude/coolify-llms.txt` (global, available across projects).

## Game roadmap

Before proposing or building a new game, read `GAME-ROADMAP.md`. It holds the IB PYP-aligned
design rules (no fail states, spoken English, co-play, toddler controls) and the prioritised list
of planned games. When a game from that list ships, update the roadmap.
