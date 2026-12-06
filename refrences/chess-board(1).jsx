// ChessBoard.jsx — Lightweight tinted-square board with piece glyphs
// Pieces are Unicode so no asset deps. Supports board theme, last-move
// highlight, selection ring, hint arrow, promotion to any size.

const PIECES = {
  K: '\u2654', Q: '\u2655', R: '\u2656', B: '\u2657', N: '\u2658', P: '\u2659',
  k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F',
};

// FEN board part → 8x8 grid (ranks top-down, files a..h)
function parseFenBoard(fen) {
  const rows = fen.split(' ')[0].split('/');
  return rows.map(r => {
    const row = [];
    for (const c of r) {
      if (/\d/.test(c)) for (let i = 0; i < +c; i++) row.push(null);
      else row.push(c);
    }
    return row;
  });
}

// Tinted-square themes. Each: [light, dark, lastMoveLight, lastMoveDark, hint]
const BOARD_THEMES = {
  mint:    { l: '#eef6ee', d: '#7fb48f', lm: '#fff3a8', dm: '#e8d55c', hint: '#ff6f4c' },
  lavender:{ l: '#f2edfa', d: '#9d87c9', lm: '#fde89a', dm: '#e8c55a', hint: '#ff5e7a' },
  sunset:  { l: '#fff1e0', d: '#e89060', lm: '#fff2a8', dm: '#e8c655', hint: '#5a4aff' },
  ocean:   { l: '#e8f0f6', d: '#5a88b0', lm: '#f3e8a6', dm: '#d0ba4a', hint: '#ff5a3d' },
  candy:   { l: '#ffe8f0', d: '#ff7ab0', lm: '#fff0a0', dm: '#ffc85a', hint: '#4a7bff' },
  mono:    { l: '#e9e9e9', d: '#8a8a8a', lm: '#dfd68a', dm: '#b5a84e', hint: '#ff4d4d' },
  midnight:{ l: '#3a3a52', d: '#1d1d30', lm: '#6a5fcf', dm: '#3b3280', hint: '#ff7a4d' },
  forest:  { l: '#dde5d0', d: '#5a7048', lm: '#f3d879', dm: '#caa040', hint: '#ff5a5a' },
};

function ChessBoard({
  fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 4 5',
  theme = 'mint',
  size = 320,
  flip = false,
  lastMove = null,       // [[fromR,fromC],[toR,toC]] in visual coords
  selected = null,       // [r,c]
  legalSquares = [],     // [[r,c],...]
  hint = null,           // [[fromR,fromC],[toR,toC]] — drawn as arrow
  onSquareClick,
  showCoords = true,
  pieceShadow = true,
}) {
  const t = BOARD_THEMES[theme] || BOARD_THEMES.mint;
  const grid = parseFenBoard(fen);
  const sq = size / 8;

  const rows = flip ? [...grid].reverse().map(r => [...r].reverse()) : grid;

  const isLast = (r, c) => lastMove && lastMove.some(([rr, cc]) => rr === r && cc === c);
  const isSel  = (r, c) => selected && selected[0] === r && selected[1] === c;
  const isLegal= (r, c) => legalSquares.some(([rr, cc]) => rr === r && cc === c);

  return (
    <div style={{
      width: size, height: size, position: 'relative',
      borderRadius: 6, overflow: 'hidden',
      boxShadow: '0 6px 20px rgba(0,0,0,0.15), 0 1px 2px rgba(0,0,0,0.1)',
    }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ display: 'block' }}>
        {/* squares */}
        {rows.map((row, r) => row.map((piece, c) => {
          const light = (r + c) % 2 === 0;
          const last = isLast(r, c);
          const fill = last ? (light ? t.lm : t.dm) : (light ? t.l : t.d);
          return (
            <g key={`${r}-${c}`} onClick={() => onSquareClick && onSquareClick(r, c)} style={{ cursor: onSquareClick ? 'pointer' : 'default' }}>
              <rect x={c * sq} y={r * sq} width={sq} height={sq} fill={fill} />
              {isSel(r, c) && (
                <rect x={c * sq + 2} y={r * sq + 2} width={sq - 4} height={sq - 4}
                  fill="none" stroke={t.hint} strokeWidth="3" rx="2" opacity="0.85" />
              )}
              {isLegal(r, c) && !piece && (
                <circle cx={c * sq + sq / 2} cy={r * sq + sq / 2} r={sq * 0.14}
                  fill={t.hint} opacity="0.4" />
              )}
              {isLegal(r, c) && piece && (
                <circle cx={c * sq + sq / 2} cy={r * sq + sq / 2} r={sq * 0.46}
                  fill="none" stroke={t.hint} strokeWidth="3" opacity="0.55" />
              )}
              {piece && (
                <text
                  x={c * sq + sq / 2} y={r * sq + sq / 2 + sq * 0.07}
                  textAnchor="middle" dominantBaseline="central"
                  fontSize={sq * 0.78}
                  style={{
                    fontFamily: '"Arial Unicode MS", "Noto Sans Symbols 2", "Segoe UI Symbol", sans-serif',
                    fontWeight: 400,
                    fill: /[A-Z]/.test(piece) ? '#ffffff' : '#1a1a1a',
                    paintOrder: 'stroke',
                    stroke: /[A-Z]/.test(piece) ? '#1a1a1a' : '#ffffff',
                    strokeWidth: sq * 0.018,
                    filter: pieceShadow ? 'drop-shadow(0 1px 1px rgba(0,0,0,0.25))' : undefined,
                  }}>
                  {PIECES[piece]}
                </text>
              )}
              {/* rank label */}
              {showCoords && c === 0 && (
                <text x={c * sq + 3} y={r * sq + 11}
                  fontSize={9} fontWeight={700}
                  fill={light ? t.d : t.l} opacity="0.75"
                  style={{ fontFamily: '-apple-system, system-ui' }}>
                  {flip ? (r + 1) : (8 - r)}
                </text>
              )}
              {/* file label */}
              {showCoords && r === 7 && (
                <text x={c * sq + sq - 8} y={r * sq + sq - 3}
                  fontSize={9} fontWeight={700}
                  fill={light ? t.d : t.l} opacity="0.75"
                  style={{ fontFamily: '-apple-system, system-ui' }}>
                  {flip ? 'hgfedcba'[c] : 'abcdefgh'[c]}
                </text>
              )}
            </g>
          );
        }))}
        {/* hint arrow */}
        {hint && (() => {
          const [[fr, fc], [tr, tc]] = hint;
          const x1 = fc * sq + sq / 2, y1 = fr * sq + sq / 2;
          const x2 = tc * sq + sq / 2, y2 = tr * sq + sq / 2;
          const dx = x2 - x1, dy = y2 - y1;
          const len = Math.hypot(dx, dy);
          const ux = dx / len, uy = dy / len;
          const hx = x2 - ux * sq * 0.3, hy = y2 - uy * sq * 0.3;
          return (
            <g opacity="0.85">
              <defs>
                <marker id={`ah-${theme}`} viewBox="0 0 10 10" refX="6" refY="5"
                  markerWidth="5" markerHeight="5" orient="auto">
                  <path d="M 0 0 L 10 5 L 0 10 z" fill={t.hint} />
                </marker>
              </defs>
              <line x1={x1} y1={y1} x2={hx} y2={hy}
                stroke={t.hint} strokeWidth={sq * 0.14}
                strokeLinecap="round" markerEnd={`url(#ah-${theme})`} />
            </g>
          );
        })()}
      </svg>
    </div>
  );
}

Object.assign(window, { ChessBoard, BOARD_THEMES });
