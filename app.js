import { Chess } from 'https://esm.sh/chess.js@1.4.0';

const $ = (id) => document.getElementById(id);
const PIECES = {
  wk:'♔', wq:'♕', wr:'♖', wb:'♗', wn:'♘', wp:'♙',
  bk:'♚', bq:'♛', br:'♜', bb:'♝', bn:'♞', bp:'♟'
};
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
let game = null;
let history = [];
let positions = [START_FEN];
let currentPly = 0;
let engine = null;
let engineReady = false;
let currentRequest = 0;
let pendingUci = null;

function setStatus(message, kind='normal') {
  $('importStatus').textContent = message;
  $('importStatus').className = 'status-text ' + kind;
}
function setEngineStatus(message) { $('engineStatus').textContent = message; }
function makeHistory(pgn) {
  const loaded = new Chess();
  loaded.loadPgn(pgn);
  const moves = loaded.history({ verbose: true });
  const replay = new Chess();
  const fens = [replay.fen()];
  for (const move of moves) {
    replay.move({ from: move.from, to: move.to, promotion: move.promotion });
    fens.push(replay.fen());
  }
  return { loaded, moves, fens };
}
function boardData(fen) {
  const position = new Chess(fen);
  return { position, board: position.board() };
}
function renderBoard() {
  const fen = positions[currentPly] || START_FEN;
  const { position, board } = boardData(fen);
  const root = $('chessboard');
  root.innerHTML = '';
  for (let r=0; r<8; r++) {
    for (let c=0; c<8; c++) {
      const cell = document.createElement('div');
      cell.className = 'square ' + ((r+c)%2 ? 'dark' : 'light');
      const piece = board[r][c];
      if (piece) {
        const span = document.createElement('span');
        span.className = 'piece ' + (piece.color === 'w' ? 'white' : 'black');
        span.textContent = PIECES[piece.color + piece.type];
        cell.appendChild(span);
      }
      if (c === 0) {
        const coord = document.createElement('span');
        coord.className = 'coord'; coord.textContent = String(8-r); cell.appendChild(coord);
      }
      if (r === 7) {
        const coord = document.createElement('span');
        coord.className = 'coord'; coord.style.left = 'auto'; coord.style.right = '3px'; coord.style.top = 'auto'; coord.style.bottom = '2px'; coord.textContent = 'abcdefgh'[c]; cell.appendChild(coord);
      }
      root.appendChild(cell);
    }
  }
  $('positionLabel').textContent = currentPly === 0 ? 'سەرەتای یاری' : `دوای ${currentPly} جووڵە`;
  $('turnBadge').textContent = position.turn() === 'w' ? 'نۆرەی سپییەکان' : 'نۆرەی ڕەشەکان';
  $('fenLabel').textContent = 'FEN: ' + fen;
  $('plyCounter').textContent = `${currentPly} / ${history.length}`;
  $('firstBtn').disabled = currentPly === 0;
  $('prevBtn').disabled = currentPly === 0;
  $('nextBtn').disabled = currentPly >= history.length;
  $('lastBtn').disabled = currentPly >= history.length;
  $('analyzeBtn').disabled = !game;
}
function renderMoves() {
  const root = $('moveList');
  root.innerHTML = '';
  if (!history.length) {
    root.className = 'move-list empty-list';
    root.textContent = 'دوای هێنانەناوی PGN، جووڵەکان لێرە دەردەکەون.';
    return;
  }
  root.className = 'move-list';
  for (let i=0; i<history.length; i+=2) {
    const pair = document.createElement('div'); pair.className = 'move-pair';
    const no = document.createElement('span'); no.className='move-no'; no.textContent = `${Math.floor(i/2)+1}.`;
    pair.appendChild(no);
    for (let j=i; j<Math.min(i+2,history.length); j++) {
      const btn = document.createElement('button');
      btn.className = 'move-chip' + (currentPly === j+1 ? ' active' : '');
      btn.textContent = history[j].san;
      btn.title = `${j+1}. ${history[j].san}`;
      btn.addEventListener('click', () => { cancelAnalysis(); currentPly = j+1; renderBoard(); renderMoves(); clearAnalysis(); });
      pair.appendChild(btn);
    }
    if (i+1 >= history.length) { const blank = document.createElement('span'); pair.appendChild(blank); }
    root.appendChild(pair);
  }
}
function cancelAnalysis() {
  currentRequest++;
  if (pendingUci !== null) {
    try { engine?.postMessage('stop'); } catch {}
  }
  pendingUci = null;
  $('analyzeBtn').disabled = !game;
}
function clearAnalysis() {
  $('evalText').textContent = '—';
  $('bestMove').textContent = 'شیکاری نوێ پێویستە';
  $('analysisDetail').textContent = 'ئەم پۆزیشەنە شیکاری نەکراوە.';
  $('principalVariation').textContent = '—';
  $('depthLabel').textContent = 'Depth —';
  $('progressBar').style.width = '0%';
}
function importPgn(pgn) {
  if (!pgn.trim()) { setStatus('تکایە PGN دابنێ یان فایلێک هەڵبژێرە.', 'error'); return; }
  try {
    const data = makeHistory(pgn);
    game = data.loaded; history = data.moves; positions = data.fens; currentPly = 0;
    const headers = game.header();
    const white = headers.White || 'سپێ';
    const black = headers.Black || 'ڕەش';
    $('gameInfo').textContent = `${white}  ــ  ${black}  |  ${history.length} جووڵە${headers.Result ? '  |  '+headers.Result : ''}`;
    setStatus(`یاری بارکرا؛ ${history.length} جووڵە دۆزرایەوە.`, 'success');
    clearAnalysis(); renderBoard(); renderMoves();
    setEngineStatus('پۆزیشەنێک هەڵبژێرە و شیکاری بکە.');
  } catch (error) {
    setStatus('PGN ـەکە دروست نییە یان جووڵەی نادروستی تێدایە.', 'error');
    console.error(error);
  }
}
function ensureEngine() {
  if (engine) return;
  setEngineStatus('Stockfish بار دەکرێت؛ بۆ یەکەم جار پێویستی بە ئینتەرنێت هەیە...');
  engine = new Worker('./engine-worker.js');
  engine.onmessage = (event) => {
    const line = String(event.data || '');
    if (line === 'uciok') { engine.postMessage('isready'); return; }
    if (line === 'readyok') { engineReady = true; setEngineStatus('Stockfish ئامادەیە.'); return; }
    if (line.startsWith('info ')) handleInfo(line);
    if (line.startsWith('bestmove ')) handleBestMove(line);
  };
  engine.onerror = (event) => {
    setEngineStatus('هەڵەی بارکردنی engine. پەیوەندی ئینتەرنێت و هۆستکردنی HTTPS بپشکنە.');
    console.error(event);
  };
  // A valid local classic worker loads the pinned engine build and its WASM from the same CDN directory.
  // The lite single-threaded build does not require SharedArrayBuffer/cross-origin isolation.
  // The stockfish.js worker responds to the UCI protocol using postMessage.
  setTimeout(() => { if (!engineReady) engine.postMessage('uci'); }, 100);
}
function handleInfo(line) {
  if (!pendingUci) return;
  const depthMatch = line.match(/\bdepth (\d+)/);
  const scoreMatch = line.match(/\bscore (cp|mate) (-?\d+)/);
  const pvMatch = line.match(/\bpv (.+)$/);
  if (depthMatch) {
    const depth = Number(depthMatch[1]);
    const target = Number($('depthSelect').value);
    $('progressBar').style.width = Math.min(96, depth / target * 100) + '%';
    $('depthLabel').textContent = `Depth ${depth}`;
  }
  if (scoreMatch) {
    const value = Number(scoreMatch[2]);
    const turn = new Chess(positions[currentPly]).turn();
    if (scoreMatch[1] === 'mate') {
      const whiteMate = turn === 'w' ? value : -value;
      $('evalText').textContent = `M${whiteMate}`;
      $('analysisDetail').textContent = whiteMate > 0 ? 'مات بۆ سپی لەو پۆزیشەنەدا.' : 'مات بۆ ڕەش لەو پۆزیشەنەدا.';
    } else {
      const whiteCp = (turn === 'w' ? value : -value) / 100;
      $('evalText').textContent = `${whiteCp > 0 ? '+' : ''}${whiteCp.toFixed(2)}`;
      $('analysisDetail').textContent = whiteCp > 0.15 ? 'پێوانەکە بە قازانجی سپییەکانە.' : whiteCp < -0.15 ? 'پێوانەکە بە قازانجی ڕەشەکانە.' : 'پۆزیشەنەکە نزیکە لە هاوسەنگی.';
    }
  }
  if (pvMatch) $('principalVariation').textContent = uciLineToSan(pvMatch[1].trim(), positions[currentPly]);
}
function uciLineToSan(pv, fen) {
  const replay = new Chess(fen); const result=[];
  for (const token of pv.split(/\s+/).slice(0,10)) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(token)) break;
    try {
      const move = replay.move({from:token.slice(0,2),to:token.slice(2,4),promotion:token[4]});
      if (!move) break; result.push(move.san);
    } catch { break; }
  }
  return result.join('  ') || '—';
}
function uciToSan(uci, fen) {
  if (!uci || uci === '(none)' || uci === '0000') return 'هیچ جووڵەیەک نییە';
  try {
    const replay = new Chess(fen);
    const move = replay.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
    return move ? `${move.san}  (${uci})` : uci;
  } catch { return uci; }
}
function handleBestMove(line) {
  if (!pendingUci) return;
  const token = line.split(/\s+/)[1];
  const fen = positions[currentPly];
  $('bestMove').textContent = uciToSan(token, fen);
  $('engineStatus').textContent = 'شیکردنەوە تەواو بوو.';
  $('progressBar').style.width = '100%';
  pendingUci = null;
}
function analyzePosition() {
  if (!game) return;
  cancelAnalysis();
  ensureEngine();
  const request = ++currentRequest;
  pendingUci = request;
  $('analyzeBtn').disabled = true;
  clearAnalysis();
  setEngineStatus(engineReady ? 'پۆزیشەنەکە شیکاری دەکرێت...' : 'چاوەڕێی ئامادەبوونی Stockfish...');
  const fen = positions[currentPly];
  const depth = Number($('depthSelect').value);
  const begin = () => {
    if (pendingUci !== request) return;
    engine.postMessage('stop');
    engine.postMessage(`position fen ${fen}`);
    engine.postMessage(`go depth ${depth}`);
  };
  if (engineReady) begin();
  else {
    const wait = setInterval(() => {
      if (engineReady && pendingUci === request) { clearInterval(wait); begin(); }
      if (pendingUci !== request) clearInterval(wait);
    }, 150);
  }
  const timer = setInterval(() => {
    if (pendingUci !== request) { clearInterval(timer); $('analyzeBtn').disabled = false; }
  }, 200);
  setTimeout(() => { if (pendingUci === request) { engine?.postMessage('stop'); pendingUci = null; $('analyzeBtn').disabled = false; setEngineStatus('کاتی شیکردنەوە تەواو بوو؛ جارێکی تر هەوڵ بدە.'); } }, 45000);
}
function clearGame() {
  cancelAnalysis(); game=null; history=[]; positions=[START_FEN]; currentPly=0;
  $('pgnInput').value=''; $('gameInfo').textContent='هیچ یارییەک بارنەکراوە.';
  $('analyzeBtn').disabled=true; setStatus('چاوەڕێی PGN ـە'); setEngineStatus('PGN بهێنە ناوەوە بۆ دەستپێکردن.');
  clearAnalysis(); renderBoard(); renderMoves();
}

$('importBtn').addEventListener('click', () => importPgn($('pgnInput').value));
$('sampleBtn').addEventListener('click', () => {
  const sample = '[Event "Sample Game"]\n[White "You"]\n[Black "Opponent"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4 8. O-O Nxc3 9. bxc3 Bxc3';
  $('pgnInput').value=sample; importPgn(sample);
});
$('pgnFile').addEventListener('change', async (event) => {
  const file=event.target.files?.[0]; if(!file) return;
  $('pgnInput').value=await file.text(); importPgn($('pgnInput').value);
});
$('firstBtn').addEventListener('click',()=>{cancelAnalysis();currentPly=0;renderBoard();renderMoves();clearAnalysis();});
$('prevBtn').addEventListener('click',()=>{cancelAnalysis();currentPly=Math.max(0,currentPly-1);renderBoard();renderMoves();clearAnalysis();});
$('nextBtn').addEventListener('click',()=>{cancelAnalysis();currentPly=Math.min(history.length,currentPly+1);renderBoard();renderMoves();clearAnalysis();});
$('lastBtn').addEventListener('click',()=>{cancelAnalysis();currentPly=history.length;renderBoard();renderMoves();clearAnalysis();});
$('analyzeBtn').addEventListener('click', analyzePosition);
$('copyFenBtn').addEventListener('click', async()=>{
  try {await navigator.clipboard.writeText(positions[currentPly]); $('copyFenBtn').textContent='✓';setTimeout(()=>$('copyFenBtn').textContent='▢',1000);} catch { $('engineStatus').textContent='کۆپیکردنی FEN لەلایەن وێبگەڕەکەوە ڕێگەپێدراو نییە.'; }
});
$('resetBtn').addEventListener('click',clearGame);

renderBoard(); renderMoves();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(console.warn));
}
