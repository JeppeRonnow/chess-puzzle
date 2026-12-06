import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { View, Dimensions, Platform } from 'react-native';
import Svg, { G, Rect, Text as SvgText, Path } from 'react-native-svg';
import { Image } from 'expo-image';
import { GestureDetector, usePanGesture, type PanGestureConfig } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import Animated, {
  Easing,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { FONTS } from '@/constants/fonts';

const PIECE_IMAGES: Record<string, any> = {
  K: require('@/assets/pieces/king-w.svg'),
  Q: require('@/assets/pieces/queen-w.svg'),
  R: require('@/assets/pieces/rook-w.svg'),
  B: require('@/assets/pieces/bishop-w.svg'),
  N: require('@/assets/pieces/knight-w.svg'),
  P: require('@/assets/pieces/pawn-w.svg'),
  k: require('@/assets/pieces/king-b.svg'),
  q: require('@/assets/pieces/queen-b.svg'),
  r: require('@/assets/pieces/rook-b.svg'),
  b: require('@/assets/pieces/bishop-b.svg'),
  n: require('@/assets/pieces/knight-b.svg'),
  p: require('@/assets/pieces/pawn-b.svg'),
};

const IS_WEB = Platform.OS === 'web';

// ---- Motion tuning ----
const SLIDE_EASING = Easing.bezier(0.45, 0, 0.2, 1); // smooth in-out for board moves
const SETTLE_EASING = Easing.out(Easing.cubic); // quick settle after a drop
const LIFT_SPRING = { mass: 0.4, stiffness: 420, damping: 22 };
const DRAG_THRESHOLD_PX = 5;
// On touch devices lift the dragged piece above the finger so it stays visible.
const TOUCH_LIFT = IS_WEB ? 0 : 0.45;

const haptic = {
  pick: () => { if (!IS_WEB) Haptics.selectionAsync().catch(() => {}); },
  drop: () => { if (!IS_WEB) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); },
};

function parseFenBoard(fen: string) {
  const rows = fen.split(' ')[0].split('/');
  return rows.map(r => {
    const row: (string | null)[] = [];
    for (const c of r) {
      if (/\d/.test(c)) {
        for (let i = 0; i < parseInt(c, 10); i++) row.push(null);
      } else {
        row.push(c);
      }
    }
    return row;
  });
}

type BoardTheme = {
  light: string; dark: string;
  /** Last-move squares (light / dark). */
  lastLight: string; lastDark: string;
  /** Selected-piece square overlay. */
  select: string;
  /** Legal-move dots and capture corners. */
  dot: string;
  /** Hint ring and arrow. */
  hint: string;
  error: string;
};

export const BOARD_THEMES = {
  // Muted sage and cream: calm, classic, and sits well next to the app's violet and beige.
  sage: {
    light: '#eceed6', dark: '#86a571', lastLight: '#f4f08a', lastDark: '#c3c955',
    select: 'rgba(250, 232, 90, 0.55)', dot: 'rgba(28, 45, 25, 0.22)', hint: '#f97849', error: '#ff5a5a',
  },
  wood: {
    light: '#f0dcbc', dark: '#b88b62', lastLight: '#f3e78a', lastDark: '#d2b352',
    select: 'rgba(250, 232, 90, 0.5)', dot: 'rgba(45, 28, 10, 0.22)', hint: '#14b8a6', error: '#ff5a5a',
  },
  slate: {
    light: '#e6ebf0', dark: '#8597ac', lastLight: '#f1ec98', lastDark: '#b8b56a',
    select: 'rgba(250, 232, 90, 0.5)', dot: 'rgba(15, 25, 40, 0.22)', hint: '#f97849', error: '#ff5a5a',
  },
  candy: {
    light: '#ffe8f0', dark: '#ff7ab0', lastLight: '#fff0a0', lastDark: '#ffc85a',
    select: 'rgba(74, 123, 255, 0.5)', dot: 'rgba(74, 123, 255, 0.5)', hint: '#4a7bff', error: '#ff5a5a',
  },
} satisfies Record<string, BoardTheme>;

export type BoardThemeName = keyof typeof BOARD_THEMES;

// ---------------------------------------------------------------------------
// Piece tracking: give every piece a stable id across FEN changes so it can
// slide from its old square to its new one instead of being re-mounted.
// ---------------------------------------------------------------------------
type TrackedPiece = { id: number; code: string; sq: number; dying: boolean; born: boolean };

const sqDist = (a: number, b: number) =>
  Math.hypot((a >> 3) - (b >> 3), (a & 7) - (b & 7));

function diffPieces(prev: TrackedPiece[], grid: (string | null)[][], nextId: () => number): TrackedPiece[] {
  const target = new Map<number, string>();
  grid.forEach((row, r) => row.forEach((p, c) => { if (p) target.set(r * 8 + c, p); }));

  const alive = prev.filter(p => !p.dying);
  const result: TrackedPiece[] = [];
  const unmatchedPrev = new Set(alive);

  // 1. Pieces that didn't move.
  for (const p of alive) {
    if (target.get(p.sq) === p.code) {
      result.push({ ...p, born: false });
      unmatchedPrev.delete(p);
      target.delete(p.sq);
    }
  }

  // 2. Pieces that moved: match same piece type to the nearest vacated piece.
  const claim = (sq: number, code: string, match: (p: TrackedPiece) => boolean) => {
    let best: TrackedPiece | null = null;
    for (const p of unmatchedPrev) {
      if (!match(p)) continue;
      if (!best || sqDist(p.sq, sq) < sqDist(best.sq, sq)) best = p;
    }
    if (!best) return false;
    unmatchedPrev.delete(best);
    result.push({ ...best, code, sq, born: false });
    target.delete(sq);
    return true;
  };
  for (const [sq, code] of [...target]) claim(sq, code, p => p.code === code);

  // 3. Promotions: a pawn of the same colour turns into the new piece.
  for (const [sq, code] of [...target]) {
    const isWhite = code === code.toUpperCase();
    claim(sq, code, p => p.code === (isWhite ? 'P' : 'p'));
  }

  // 4. Anything left on the board is new (e.g. a capture undone by stepping back).
  for (const [sq, code] of target) {
    result.push({ id: nextId(), code, sq, dying: false, born: prev.length > 0 });
  }

  // 5. Anything left from before was captured: keep it briefly to fade out.
  for (const p of unmatchedPrev) result.push({ ...p, dying: true, born: false });

  return result;
}

function useTrackedPieces(grid: (string | null)[][], fen: string) {
  const [state, setState] = useState<{ fen: string | null; pieces: TrackedPiece[]; nextId: number }>(
    { fen: null, pieces: [], nextId: 0 },
  );
  if (state.fen !== fen) {
    // Derive the new piece list during render (React's "store info from previous renders" pattern).
    let nextId = state.nextId;
    const pieces = diffPieces(state.pieces, grid, () => ++nextId);
    setState({ fen, pieces, nextId });
    return pieces;
  }
  return state.pieces;
}

// ---------------------------------------------------------------------------

interface ChessBoardProps {
  fen?: string;
  theme?: BoardThemeName;
  size?: number;
  flip?: boolean;
  lastMove?: [[number, number], [number, number]] | null;
  animatingMove?: [[number, number], [number, number]] | null;
  wrongSquare?: [number, number];
  hintSquare?: [number, number] | null;
  hintMove?: [[number, number], [number, number]] | null;
  selected?: [number, number] | null;
  legalSquares?: [number, number][];
  onSquareClick?: (r: number, c: number) => void;
  onPieceDrop?: (fromR: number, fromC: number, toR: number, toC: number) => boolean | void;
  /** Colour the user plays. Defaults to the side to move. */
  playerColor?: 'w' | 'b';
  /** When false, pieces cannot be picked up. */
  interactive?: boolean;
  showCoords?: boolean;
  pieceShadow?: boolean;
}

type DragState = {
  dragIdx: SharedValue<number>;
  dragActive: SharedValue<boolean>;
  dragX: SharedValue<number>;
  dragY: SharedValue<number>;
};

const Piece = React.memo(function Piece({
  code, visIdx, sq, dying, born, settleToken, drag, shadow,
}: {
  code: string; visIdx: number; sq: number; dying: boolean; born: boolean;
  settleToken: number; drag: DragState; shadow: boolean;
}) {
  const tx = (visIdx & 7) * sq;
  const ty = (visIdx >> 3) * sq;
  const posX = useSharedValue(tx);
  const posY = useSharedValue(ty);
  const lift = useSharedValue(0);
  const moving = useSharedValue(0);
  const opacity = useSharedValue(born ? 0 : 1);
  const dragged = useSharedValue(false);

  // Slide to the target square whenever it changes (or after a drop settles).
  useEffect(() => {
    const dx = tx - posX.get();
    const dy = ty - posY.get();
    const dist = Math.hypot(dx, dy);
    if (dist < 0.5) return;
    const squares = dist / sq;
    const settling = squares < 1;
    const duration = settling ? 140 : Math.min(320, 170 + squares * 22);
    const easing = settling ? SETTLE_EASING : SLIDE_EASING;
    moving.set(1);
    posX.set(withTiming(tx, { duration, easing }));
    posY.set(withTiming(ty, { duration, easing }, finished => {
      if (finished) moving.set(0);
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tx, ty, settleToken]);

  useEffect(() => {
    if (dying) {
      // Fade out under the capturing piece as it lands.
      opacity.set(withDelay(90, withTiming(0, { duration: 160 })));
    } else if (opacity.get() < 1) {
      opacity.set(withTiming(1, { duration: 200 }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dying]);

  // Follow the pointer while this piece is being dragged.
  useAnimatedReaction(
    () => drag.dragActive.get() && drag.dragIdx.get() === visIdx && !dying,
    (isDragged, was) => {
      if (isDragged === was) return;
      dragged.set(isDragged);
      lift.set(withSpring(isDragged ? 1 : 0, LIFT_SPRING));
    },
    [visIdx, dying],
  );
  useAnimatedReaction(
    () => (dragged.get() ? [drag.dragX.get(), drag.dragY.get()] : null),
    (p) => {
      if (!p) return;
      posX.set(p[0] - sq / 2);
      posY.set(p[1] - sq / 2);
    },
    [sq],
  );

  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    zIndex: dragged.get() ? 100 : moving.get() ? 50 : dying ? 0 : 1,
    transform: [
      { translateX: posX.get() },
      { translateY: posY.get() },
      { scale: 1 + lift.get() * 0.18 },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute', left: 0, top: 0, width: sq, height: sq,
          ...(IS_WEB && shadow ? { filter: 'drop-shadow(0px 2px 2px rgba(0,0,0,0.35))' } : {}),
        } as any,
        style,
      ]}
    >
      <Image
        source={PIECE_IMAGES[code]}
        style={{ width: sq, height: sq }}
        contentFit="contain"
        //@ts-ignore
        draggable={false}
      />
    </Animated.View>
  );
});

function LegalMarker({ visIdx, sq, capture, color }: { visIdx: number; sq: number; capture: boolean; color: string }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withTiming(1, { duration: 160, easing: Easing.out(Easing.back(2)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, p.get()),
    transform: [{ scale: capture ? 1.15 - 0.15 * p.get() : 0.3 + 0.7 * p.get() }],
  }));
  const x = (visIdx & 7) * sq;
  const y = (visIdx >> 3) * sq;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: y, width: sq, height: sq }, style]}>
      {capture ? (
        <Svg width={sq} height={sq}>
          <Path
            d={`M0 0 h${sq} v${sq} h${-sq} Z M${sq / 2} 0 a${sq / 2} ${sq / 2} 0 1 0 0 ${sq} a${sq / 2} ${sq / 2} 0 1 0 0 ${-sq} Z`}
            fill={color}
            fillRule="evenodd"
          />
        </Svg>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: sq * 0.32, height: sq * 0.32, borderRadius: sq, backgroundColor: color }} />
        </View>
      )}
    </Animated.View>
  );
}

/** Soft glow with a gently pulsing ring around the piece the hint points at. */
function HintSquare({ visIdx, sq, color }: { visIdx: number; sq: number; color: string }) {
  const appear = useSharedValue(0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    appear.set(withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
    pulse.set(withRepeat(withSequence(
      withTiming(1, { duration: 900, easing: Easing.inOut(Easing.sin) }),
      withTiming(0, { duration: 900, easing: Easing.inOut(Easing.sin) }),
    ), -1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const glow = useAnimatedStyle(() => ({ opacity: appear.get() }));
  const ring = useAnimatedStyle(() => ({
    opacity: appear.get() * (0.55 + 0.45 * pulse.get()),
    transform: [{ scale: 0.94 + 0.04 * pulse.get() }],
  }));
  const inset = sq * 0.06;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: (visIdx & 7) * sq, top: (visIdx >> 3) * sq, width: sq, height: sq }}>
      <Animated.View style={[{ position: 'absolute', inset: 0, backgroundColor: color + '2e' }, glow]} />
      <Animated.View
        style={[{
          position: 'absolute', left: inset, top: inset, right: inset, bottom: inset,
          borderWidth: Math.max(2.5, sq * 0.07), borderColor: color, borderRadius: sq * 0.16,
        }, ring]}
      />
    </View>
  );
}

/** Arrow from the hinted piece to its target. Knight moves get an L-shaped arrow. */
function HintArrow({ from, to, sq, size, color }: {
  from: [number, number]; to: [number, number]; sq: number; size: number; color: string;
}) {
  const appear = useSharedValue(0);
  useEffect(() => {
    appear.set(withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({ opacity: appear.get() }));

  const center = ([r, c]: [number, number]) => [c * sq + sq / 2, r * sq + sq / 2];
  const [x1, y1] = center(from);
  const [x2, y2] = center(to);
  const dr = Math.abs(to[0] - from[0]);
  const dc = Math.abs(to[1] - from[1]);
  const isKnight = (dr === 1 && dc === 2) || (dr === 2 && dc === 1);
  // Knights: go along the long leg first, then turn.
  const points = isKnight ? [[x1, y1], dr > dc ? [x1, y2] : [x2, y1], [x2, y2]] : [[x1, y1], [x2, y2]];

  const [px, py] = points[points.length - 2];
  const len = Math.hypot(x2 - px, y2 - py);
  const ux = (x2 - px) / len, uy = (y2 - py) / len;
  const headLen = sq * 0.42;
  const headHalf = sq * 0.25;
  // The shaft stops where the head begins; the tip lands just short of the target's center.
  const tipX = x2 - ux * sq * 0.08, tipY = y2 - uy * sq * 0.08;
  const baseX = tipX - ux * headLen, baseY = tipY - uy * headLen;
  const shaft = [...points.slice(0, -1), [baseX + ux * 1, baseY + uy * 1]];
  const shaftPath = shaft.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ');
  const headPath = `M ${tipX} ${tipY} L ${baseX - uy * headHalf} ${baseY + ux * headHalf} L ${baseX + uy * headHalf} ${baseY - ux * headHalf} Z`;

  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size, zIndex: 60 }, style]}>
      <Svg width={size} height={size}>
        <G opacity={0.82}>
          <Path d={shaftPath} stroke={color} strokeWidth={sq * 0.17} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Path d={headPath} fill={color} strokeLinejoin="round" stroke={color} strokeWidth={sq * 0.04} />
        </G>
      </Svg>
    </Animated.View>
  );
}

function SelectedSquare({ visIdx, sq, color }: { visIdx: number | null; sq: number; color: string }) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const o = useSharedValue(0);
  useEffect(() => {
    if (visIdx === null) {
      o.set(withTiming(0, { duration: 120 }));
    } else {
      x.set((visIdx & 7) * sq);
      y.set((visIdx >> 3) * sq);
      o.set(0.5);
      o.set(withTiming(1, { duration: 140 }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visIdx, sq]);
  const style = useAnimatedStyle(() => ({
    opacity: o.get(),
    transform: [{ translateX: x.get() }, { translateY: y.get() }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: 0, top: 0, width: sq, height: sq, backgroundColor: color }, style]}
    />
  );
}

export default function ChessBoard({
  fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 4 5',
  theme = 'sage',
  size = Dimensions.get('window').width - 40,
  flip = false,
  lastMove = null,
  wrongSquare,
  hintSquare = null,
  hintMove = null,
  selected = null,
  legalSquares = [],
  onSquareClick,
  onPieceDrop,
  playerColor,
  interactive = true,
  showCoords = true,
  pieceShadow = true,
}: ChessBoardProps) {
  const t: BoardTheme = BOARD_THEMES[theme] ?? BOARD_THEMES.sage;
  const sq = size / 8;

  const grid = useMemo(() => parseFenBoard(fen), [fen]);
  const pieces = useTrackedPieces(grid, fen);
  const sideToMove = (fen.split(' ')[1] || 'w') as 'w' | 'b';
  const me = playerColor ?? sideToMove;

  // Logical (r, c) <-> visual square index (0..63, top-left first).
  const toVis = useCallback((r: number, c: number) => (flip ? (7 - r) * 8 + (7 - c) : r * 8 + c), [flip]);
  const fromVis = useCallback((i: number): [number, number] => {
    const r = i >> 3, c = i & 7;
    return flip ? [7 - r, 7 - c] : [r, c];
  }, [flip]);

  // ---- Drag state (UI thread) ----
  const dragIdx = useSharedValue(-1);
  const dragActive = useSharedValue(false);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const draggable = useSharedValue<boolean[]>(new Array(64).fill(false));
  const drag = useMemo(() => ({ dragIdx, dragActive, dragX, dragY }), [dragIdx, dragActive, dragX, dragY]);

  const canMove = interactive && sideToMove === me;
  useEffect(() => {
    const mask = new Array(64).fill(false);
    if (canMove) {
      grid.forEach((row, r) => row.forEach((p, c) => {
        if (p && (p === p.toUpperCase() ? 'w' : 'b') === me) mask[toVis(r, c)] = true;
      }));
    }
    draggable.set(mask);
  }, [grid, canMove, me, toVis, draggable]);

  // ---- Interaction (JS thread) ----
  const [settleToken, setSettleToken] = useState(0);
  const [ghost, setGhost] = useState<{ code: string; visIdx: number } | null>(null);
  const selectedRef = useRef(selected);
  useLayoutEffect(() => { selectedRef.current = selected; }, [selected]);
  const wasSelectedOnDown = useRef(false);

  const isSelected = (r: number, c: number) => {
    const s = selectedRef.current;
    return !!s && s[0] === r && s[1] === c;
  };

  const onDown = useCallback((visIdx: number, isDraggable: boolean) => {
    const [r, c] = fromVis(visIdx);
    if (isDraggable) {
      wasSelectedOnDown.current = isSelected(r, c);
      const code = grid[r][c];
      setGhost(code ? { code, visIdx } : null);
      if (!wasSelectedOnDown.current) {
        haptic.pick();
        onSquareClick?.(r, c);
      }
    } else {
      // Empty square or opponent piece: act immediately so moves feel instant.
      onSquareClick?.(r, c);
    }
  }, [fromVis, grid, onSquareClick]);

  const onTapUp = useCallback((visIdx: number, isDraggable: boolean) => {
    setGhost(null);
    if (isDraggable && wasSelectedOnDown.current) {
      const [r, c] = fromVis(visIdx);
      onSquareClick?.(r, c); // second tap on the selected piece deselects it
    }
  }, [fromVis, onSquareClick]);

  const onDrop = useCallback((fromIdx: number, toIdx: number) => {
    setGhost(null);
    if (toIdx >= 0 && toIdx !== fromIdx) {
      const [fr, fc] = fromVis(fromIdx);
      const [tr, tc] = fromVis(toIdx);
      const ok = onPieceDrop?.(fr, fc, tr, tc);
      if (ok) haptic.drop();
    }
    // Let the dropped piece glide from the pointer to wherever it now belongs.
    setSettleToken(n => n + 1);
  }, [fromVis, onPieceDrop]);

  // The gesture calls into React through a ref so it never has to be rebuilt mid-drag.
  const handlers = useRef({ onDown, onTapUp, onDrop });
  useLayoutEffect(() => { handlers.current = { onDown, onTapUp, onDrop }; }, [onDown, onTapUp, onDrop]);
  const callDown = useCallback((i: number, d: boolean) => handlers.current.onDown(i, d), []);
  const callTapUp = useCallback((i: number, d: boolean) => handlers.current.onTapUp(i, d), []);
  const callDrop = useCallback((f: number, t: number) => handlers.current.onDrop(f, t), []);

  const lift = sq * TOUCH_LIFT;
  const panConfig = useMemo((): PanGestureConfig => ({
    minDistance: 0,
    maxPointers: 1,
    onBegin: e => {
      'worklet';
      const c = Math.floor(e.x / sq), r = Math.floor(e.y / sq);
      if (r < 0 || r > 7 || c < 0 || c > 7) return;
      const idx = r * 8 + c;
      const can = draggable.get()[idx];
      dragIdx.set(can ? idx : -1);
      dragActive.set(false);
      startX.set(e.x);
      startY.set(e.y);
      scheduleOnRN(callDown, idx, can);
    },
    onUpdate: e => {
      'worklet';
      if (dragIdx.get() < 0) return;
      if (!dragActive.get()) {
        if (Math.hypot(e.x - startX.get(), e.y - startY.get()) < DRAG_THRESHOLD_PX) return;
        dragActive.set(true);
      }
      dragX.set(Math.min(Math.max(e.x, 0), size));
      dragY.set(Math.min(Math.max(e.y - lift, 0), size));
    },
    onFinalize: () => {
      'worklet';
      const from = dragIdx.get();
      const wasDragging = dragActive.get();
      dragIdx.set(-1);
      dragActive.set(false);
      if (from >= 0 && wasDragging) {
        const c = Math.floor(dragX.get() / sq), r = Math.floor(dragY.get() / sq);
        const to = r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1;
        scheduleOnRN(callDrop, from, to);
      } else {
        const startIdx = Math.floor(startY.get() / sq) * 8 + Math.floor(startX.get() / sq);
        scheduleOnRN(callTapUp, startIdx, from >= 0);
      }
    },
  }), [sq, size, lift, callDown, callTapUp, callDrop, draggable, dragIdx, dragActive, dragX, dragY, startX, startY]);
  // Config must keep its identity between renders, or the gesture is re-registered every render.
  const gesture = usePanGesture(panConfig);

  // Hover target + origin ghost while dragging.
  const dragVis = useSharedValue(0);
  useAnimatedReaction(
    () => dragActive.get(),
    (active, was) => {
      if (active !== was) dragVis.set(withTiming(active ? 1 : 0, { duration: active ? 90 : 140 }));
    },
  );
  const hoverStyle = useAnimatedStyle(() => {
    const c = Math.min(7, Math.floor(dragX.get() / sq));
    const r = Math.min(7, Math.floor(dragY.get() / sq));
    return {
      opacity: dragVis.get(),
      transform: [{ translateX: c * sq }, { translateY: r * sq }],
    };
  });
  const ghostStyle = useAnimatedStyle(() => ({ opacity: dragVis.get() * 0.3 }));

  // ---- Static board layer (memoised so selection/drag don't re-render it) ----
  const lastKey = lastMove ? lastMove.flat().join(',') : '';
  const wrongKey = wrongSquare ? wrongSquare.join(',') : '';
  const hintMoveKey = hintMove ? hintMove.flat().join(',') : '';

  const boardSvg = useMemo(() => {
    const isLast = (r: number, c: number) => !!lastMove && lastMove.some(([rr, cc]) => rr === r && cc === c);
    const isWrong = (r: number, c: number) => !!wrongSquare && wrongSquare[0] === r && wrongSquare[1] === c;
    const squares = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const [lr, lc] = flip ? [7 - r, 7 - c] : [r, c];
        const light = (r + c) % 2 === 0;
        const last = isLast(lr, lc);
        const fill = last ? (light ? t.lastLight : t.lastDark) : (light ? t.light : t.dark);
        squares.push(
          <G key={`${r}-${c}`}>
            <Rect x={c * sq} y={r * sq} width={sq} height={sq} fill={fill} />
            {isWrong(lr, lc) && (
              <>
                <Rect x={c * sq} y={r * sq} width={sq} height={sq} fill={t.error} opacity="0.6" />
                <Rect x={c * sq + 4} y={r * sq + 4} width={sq - 8} height={sq - 8}
                  fill="none" stroke={t.error} strokeWidth="4" rx="4" />
              </>
            )}
            {showCoords && c === 0 && (
              <SvgText x={c * sq + 4} y={r * sq + 14} fontSize={12}
                fontFamily={FONTS.black}
                fill={light ? t.dark : t.light} opacity="0.9">
                {flip ? (r + 1) : (8 - r)}
              </SvgText>
            )}
            {showCoords && r === 7 && (
              <SvgText x={c * sq + sq - 10} y={r * sq + sq - 4} fontSize={12}
                fontFamily={FONTS.black}
                fill={light ? t.dark : t.light} opacity="0.9">
                {flip ? 'hgfedcba'[c] : 'abcdefgh'[c]}
              </SvgText>
            )}
          </G>,
        );
      }
    }
    return <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>{squares}</Svg>;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, sq, flip, theme, showCoords, lastKey, wrongKey]);

  const v = (rc: [number, number]): [number, number] => (flip ? [7 - rc[0], 7 - rc[1]] : rc);
  const hintVis = hintSquare ? toVis(hintSquare[0], hintSquare[1]) : null;

  const selectedVis = selected ? toVis(selected[0], selected[1]) : null;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[
          { width: size, height: size, borderRadius: 8, overflow: 'hidden', backgroundColor: t.dark },
          IS_WEB ? ({ cursor: 'pointer', userSelect: 'none', touchAction: 'none' } as any) : null,
        ]}
      >
        {boardSvg}

        <SelectedSquare visIdx={selectedVis} sq={sq} color={t.select} />

        {hintVis !== null && <HintSquare key={`hint-${hintVis}`} visIdx={hintVis} sq={sq} color={t.hint} />}

        {legalSquares.map(([r, c]) => {
          const vis = toVis(r, c);
          const capture = !!grid[r]?.[c];
          return <LegalMarker key={`${vis}-${capture}`} visIdx={vis} sq={sq} capture={capture} color={t.dot} />;
        })}

        <Animated.View
          pointerEvents="none"
          style={[{
            position: 'absolute', left: 0, top: 0, width: sq, height: sq,
            borderWidth: Math.max(3, sq * 0.06), borderColor: 'rgba(255,255,255,0.85)', borderRadius: 6,
          }, hoverStyle]}
        />

        {ghost && (
          <Animated.View
            pointerEvents="none"
            style={[{
              position: 'absolute', width: sq, height: sq,
              left: (ghost.visIdx & 7) * sq, top: (ghost.visIdx >> 3) * sq,
            }, ghostStyle]}
          >
            <Image source={PIECE_IMAGES[ghost.code]} style={{ width: sq, height: sq }} contentFit="contain" />
          </Animated.View>
        )}

        {pieces.map(p => (
          <Piece
            key={p.id}
            code={p.code}
            visIdx={toVis(p.sq >> 3, p.sq & 7)}
            sq={sq}
            dying={p.dying}
            born={p.born}
            settleToken={settleToken}
            drag={drag}
            shadow={pieceShadow}
          />
        ))}

        {hintMove && (
          <HintArrow key={hintMoveKey} from={v(hintMove[0])} to={v(hintMove[1])} sq={sq} size={size} color={t.hint} />
        )}
      </Animated.View>
    </GestureDetector>
  );
}
