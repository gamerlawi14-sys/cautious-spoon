# هاوڕێی شەتر — Chess Coach

A Sorani Kurdish, mobile-first post-game chess review PWA.

## What it does
- Imports a completed game from a `.pgn` file or pasted PGN text.
- Reconstructs every legal position using `chess.js`.
- Lets the user step through the game move by move.
- Runs Stockfish.js 19 Lite single-threaded locally in a Web Worker to analyze the selected position.
- Displays the engine evaluation, best move, and principal variation.
- Does not read the Chess.com screen, connect to a live game, or provide move recommendations during an online match.

## Run it
This is a Progressive Web App. It needs to be served from HTTPS (or localhost) rather than opened directly as a `file://` document.

For a quick local preview, from this folder run:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080` in a browser.

For use on an Android phone, upload the folder contents to an HTTPS static host (for example, a static site host), open the HTTPS address in Chrome, then use the browser menu → **Add to Home screen** / **Install app**.

The first engine analysis requires an internet connection to load Stockfish.js 19 Lite and its WASM file from jsDelivr. The app shell is cached for repeat visits; the engine files are not bundled into this starter package.

## How to use after a game
1. Export or copy the PGN of a completed game from your chess service.
2. Paste it into the PGN box, or choose the `.pgn` file.
3. Select a move/position from the move list or use the navigation buttons.
4. Press **شیکردنەوەی پۆزیشەن**.

## Components and licenses
- `chess.js` 1.4.0 — BSD-2-Clause; loaded as an ES module from esm.sh.
- Stockfish.js 19.0.1 Lite single-threaded — GPL-3.0; loaded as a separate worker from jsDelivr, with the corresponding WASM fetched from the same package directory.

Stockfish.js source: https://github.com/nmrugg/stockfish.js
Stockfish.js package: https://www.npmjs.com/package/stockfish
chess.js source: https://github.com/jhlywa/chess.js
chess.js package: https://www.npmjs.com/package/chess.js

This project is an independent companion and is not affiliated with or endorsed by Chess.com.
