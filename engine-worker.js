/* Stockfish.js 19 lite single-threaded worker loader.
   The engine itself is fetched from jsDelivr and runs locally in this worker. */
const ENGINE_BASE = 'https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/';
self.Module = {
  locateFile(path) {
    return ENGINE_BASE + path;
  }
};
importScripts(ENGINE_BASE + 'stockfish-19-lite-single.js');
