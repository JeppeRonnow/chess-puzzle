import { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { Chess } from 'chess.js';
import { playMoveSound, playSound, preloadSounds } from '@/lib/sounds';

const MOVE_ANIMATION_MS = 400;
const AUTO_PLAY_DELAY_MS = 600;
const SOLUTION_MOVE_DELAY_MS = 500;
// Let the move sound land before the feedback sound plays.
const FEEDBACK_SOUND_DELAY_MS = 220;
// How long a wrong move stays on the board before it slides back by itself.
const TAKE_BACK_DELAY_MS = 750;

/** How a puzzle ended: solved with no wrong move, solved after mistakes, or solution shown. */
export type FinishOutcome = 'clean' | 'solved' | 'failed';

export type PuzzleEvents = {
  /** The puzzle ended (once per attempt). */
  onFinish?: (outcome: FinishOutcome) => void;
  /** The user played a wrong move. */
  onMistake?: () => void;
};

export function usePuzzleEngine(fen: string, movesUci: string, events: PuzzleEvents = {}) {
  // Latest callbacks without making every handler depend on them.
  const eventsRef = useRef(events);
  useLayoutEffect(() => {
    eventsRef.current = events;
  });
  const moves = useMemo(() => movesUci.split(' '), [movesUci]);
  const [fenState, setFenState] = useState(fen);
  const gameRef = useRef(new Chess(fen));
  const [currentMoveIndex, setCurrentMoveIndex] = useState(0);
  const [status, setStatus] = useState<'playing' | 'wrong' | 'solved' | 'showing_solution'>('playing');
  /** Wrong moves made on this puzzle; also used to trigger the board shake. */
  const [mistakes, setMistakes] = useState(0);
  /** True after a wrong move, until the user finds a correct one. */
  const [tryAgain, setTryAgain] = useState(false);
  const [wrongSquare, setWrongSquare] = useState<[number, number] | null>(null);
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [legalMoves, setLegalMoves] = useState<string[]>([]);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [hintState, setHintState] = useState<0 | 1 | 2>(0);

  useEffect(() => { preloadSounds(); }, []);

  // Timer
  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (status === 'playing') {
      timer = setInterval(() => {
        setTimeElapsed(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [status]);

  // Synchronously reset game if the initial fen/moves change
  const initialFenRef = useRef(fen);
  if (initialFenRef.current !== fen) {
    initialFenRef.current = fen;
    gameRef.current = new Chess(fen);
    setFenState(fen);
    setCurrentMoveIndex(0);
    setWrongSquare(null);
    setLastMove(null);
    setSelectedSquare(null);
    setLegalMoves([]);
    setHintState(0);
    setTimeElapsed(0);
    setMistakes(0);
    setTryAgain(false);
    setStatus('playing');
  }

  const resetGame = useCallback(() => {
    gameRef.current = new Chess(fen);
    setFenState(fen);
    setCurrentMoveIndex(0);
    setWrongSquare(null);
    setLastMove(null);
    setSelectedSquare(null);
    setLegalMoves([]);
    setHintState(0);
    setTimeElapsed(0);
    setMistakes(0);
    setTryAgain(false);
    setStatus('playing');
  }, [fen]);

  const playUci = useCallback((uci: string) => {
    const from = uci.substring(0, 2);
    const to = uci.substring(2, 4);
    // UCI may carry a promotion piece (e.g. e7e8n); default to a queen.
    const move = gameRef.current.move({ from, to, promotion: uci[4] || 'q' });
    if (!move) return false;
    playMoveSound(move, gameRef.current.inCheck());
    setFenState(gameRef.current.fen());
    setLastMove([from, to]);
    setSelectedSquare(null);
    setLegalMoves([]);
    return true;
  }, []);

  // Auto-play opponent moves
  useEffect(() => {
    if (status !== 'playing' || currentMoveIndex >= moves.length) return;
    if (currentMoveIndex % 2 !== 0) return; // Only opponent moves (even indices: 0, 2...)

    const timer = setTimeout(() => {
      const success = playUci(moves[currentMoveIndex]);
      if (success) setCurrentMoveIndex(prev => prev + 1);
    }, currentMoveIndex === 0 ? 800 : AUTO_PLAY_DELAY_MS);

    return () => clearTimeout(timer);
  }, [currentMoveIndex, status, moves, playUci]);

  // ---- INTERNAL HELPERS ----
  const squareToCoords = (sq: string): [number, number] => {
    const file = sq.charCodeAt(0) - 97;
    const rank = 8 - parseInt(sq[1], 10);
    return [rank, file];
  };

  const coordsToSquare = (r: number, c: number): string => {
    const file = String.fromCharCode(97 + c);
    const rank = 8 - r;
    return `${file}${rank}`;
  };

  /**
   * Try the user's move. A move is correct if it matches the solution, or if it
   * delivers checkmate (Lichess accepts any mating move).
   */
  const attemptMove = useCallback((fromSq: string, toSq: string, wrongCoords: [number, number]): 'illegal' | 'correct' | 'wrong' => {
    const expectedUci = moves[currentMoveIndex];
    const legal = gameRef.current.moves({ square: fromSq as any, verbose: true }).filter(m => m.to === toSq);
    if (legal.length === 0) return 'illegal';

    const matchesSolution = expectedUci.slice(0, 4) === fromSq + toSq;
    let isMate = false;
    if (!matchesSolution) {
      const probe = new Chess(gameRef.current.fen());
      probe.move({ from: fromSq, to: toSq, promotion: 'q' });
      isMate = probe.isCheckmate();
    }

    if (matchesSolution || isMate) {
      playUci(matchesSolution ? expectedUci : fromSq + toSq);
      const nextIndex = isMate ? moves.length : currentMoveIndex + 1;
      setCurrentMoveIndex(nextIndex);
      setHintState(0);
      setTryAgain(false);
      if (nextIndex >= moves.length) {
        setStatus('solved');
        eventsRef.current.onFinish?.(mistakes > 0 ? 'solved' : 'clean');
        setTimeout(() => playSound('solved'), FEEDBACK_SOUND_DELAY_MS);
      }
      return 'correct';
    }

    // Legal chess move, but not the puzzle move.
    const wrongMove = gameRef.current.move({ from: fromSq, to: toSq, promotion: 'q' });
    playMoveSound(wrongMove, gameRef.current.inCheck());
    setTimeout(() => playSound('wrong'), FEEDBACK_SOUND_DELAY_MS);
    eventsRef.current.onMistake?.();
    setFenState(gameRef.current.fen());
    setWrongSquare(wrongCoords);
    setSelectedSquare(null);
    setLegalMoves([]);
    setHintState(0);
    setStatus('wrong');
    setMistakes(m => m + 1);
    setTryAgain(true);

    // Slide the wrong move back by itself so the user can go again right away.
    const game = gameRef.current;
    const prev = moves[currentMoveIndex - 1];
    setTimeout(() => {
      if (gameRef.current !== game) return; // puzzle was reset, skipped or solved meanwhile
      game.undo();
      playSound('move');
      setFenState(game.fen());
      setLastMove(prev ? [prev.substring(0, 2), prev.substring(2, 4)] : null);
      setWrongSquare(null);
      setStatus('playing');
    }, TAKE_BACK_DELAY_MS);
    return 'wrong';
  }, [moves, currentMoveIndex, playUci, mistakes]);

  // Called when user taps a square (click-to-move)
  const handleSquareClick = useCallback((r: number, c: number) => {
    if (status !== 'playing' || currentMoveIndex >= moves.length) return;
    if (currentMoveIndex % 2 !== 1) return; // Not user's turn

    const square = coordsToSquare(r, c);
    const clickedPiece = gameRef.current.get(square as any);
    const isCurrentPlayerPiece = clickedPiece && clickedPiece.color === gameRef.current.turn();

    // If a piece is already selected, try to move
    if (selectedSquare) {
      const fromSq = selectedSquare;
      const toSq = square;

      // If clicking the same square, deselect
      if (fromSq === toSq) {
        setSelectedSquare(null);
        setLegalMoves([]);
        return;
      }

      const result = attemptMove(fromSq, toSq, [r, c]);
      if (result === 'illegal') {
        if (isCurrentPlayerPiece) {
          // Select the newly clicked piece instead of clearing selection
          setSelectedSquare(square);
          const newPieceMoves = gameRef.current.moves({ square: square as any, verbose: true });
          setLegalMoves(newPieceMoves.map(m => m.to));
        } else {
          setSelectedSquare(null);
          setLegalMoves([]);
        }
      }
      return;
    }

    // No piece selected yet - select if it belongs to current player
    if (isCurrentPlayerPiece) {
      setSelectedSquare(square);
      // Fetch all legal moves for this piece
      const pieceMoves = gameRef.current.moves({ square: square as any, verbose: true });
      setLegalMoves(pieceMoves.map(m => (m as any).to));
    } else {
      setSelectedSquare(null);
      setLegalMoves([]);
    }
  }, [status, currentMoveIndex, moves, attemptMove, selectedSquare]);

  // Called when user drags and drops a piece
  const handleUserMove = useCallback((fromR: number, fromC: number, toR: number, toC: number): boolean => {
    if (status !== 'playing' || currentMoveIndex >= moves.length) return false;
    if (currentMoveIndex % 2 !== 1) return false;

    const fromSq = coordsToSquare(fromR, fromC);
    const toSq = coordsToSquare(toR, toC);
    // Illegal drop: piece snaps back, and stays selected so the user can try again.
    return attemptMove(fromSq, toSq, [toR, toC]) !== 'illegal';
  }, [currentMoveIndex, status, moves, attemptMove]);

  const showSolution = useCallback(() => {
    resetGame();
    setStatus('showing_solution');
    eventsRef.current.onFinish?.('failed');

    let index = 0;
    const playNext = () => {
      if (index >= moves.length) {
        setStatus('solved');
        return;
      }
      playUci(moves[index]);
      setCurrentMoveIndex(index + 1);
      index++;
      setTimeout(playNext, MOVE_ANIMATION_MS + SOLUTION_MOVE_DELAY_MS);
    };
    setTimeout(playNext, 400);
  }, [resetGame, moves, playUci]);

  const stepBackward = useCallback(() => {
    if (currentMoveIndex > 0) {
      const newIndex = currentMoveIndex - 1;
      const g = new Chess(fen);
      let lastMoveCoords: [string, string] | null = null;
      for (let i = 0; i < newIndex; i++) {
        const u = moves[i];
        const from = u.substring(0, 2);
        const to = u.substring(2, 4);
        g.move({ from, to, promotion: u[4] || 'q' });
        lastMoveCoords = [from, to];
      }
      gameRef.current = g;
      playSound('move');
      setFenState(g.fen());
      setCurrentMoveIndex(newIndex);
      setLastMove(lastMoveCoords);
      setWrongSquare(null);
      setSelectedSquare(null);
      setLegalMoves([]);
    }
  }, [currentMoveIndex, fen, moves]);

  const stepForward = useCallback(() => {
    if (currentMoveIndex < moves.length) {
      const u = moves[currentMoveIndex];
      const from = u.substring(0, 2);
      const to = u.substring(2, 4);
      const move = gameRef.current.move({ from, to, promotion: u[4] || 'q' });
      playMoveSound(move, gameRef.current.inCheck());
      setFenState(gameRef.current.fen());
      setCurrentMoveIndex(currentMoveIndex + 1);
      setLastMove([from, to]);
      setWrongSquare(null);
      setSelectedSquare(null);
      setLegalMoves([]);
    }
  }, [currentMoveIndex, moves]);

  const getHint = useCallback(() => {
    if (status !== 'playing' || currentMoveIndex >= moves.length) return;
    if (currentMoveIndex % 2 !== 1) return;

    if (hintState === 0) setHintState(1);
    else if (hintState === 1) setHintState(2);
  }, [status, currentMoveIndex, moves, hintState]);

  const selectedCoords = selectedSquare ? squareToCoords(selectedSquare) : null;
  const legalCoords = legalMoves.map(squareToCoords);

  let hintSquare: [number, number] | null = null;
  let hintMove: [[number, number], [number, number]] | null = null;

  if (hintState >= 1 && moves[currentMoveIndex]) {
    const expected = moves[currentMoveIndex];
    hintSquare = squareToCoords(expected.substring(0, 2));
    if (hintState === 2) {
      hintMove = [hintSquare, squareToCoords(expected.substring(2, 4))];
    }
  }

  return {
    fen: fenState,
    status,
    wrongSquare,
    lastMove,
    selectedSquare: selectedCoords,
    legalMoves: legalCoords,
    currentMoveIndex,
    totalMoves: moves.length,
    timeElapsed,
    hintSquare,
    hintMove,
    handleSquareClick,
    handleUserMove,
    mistakes,
    tryAgain,
    showSolution,
    stepBackward,
    stepForward,
    getHint,
    /** A hint can be shown now (the user's turn, puzzle in progress). */
    canHint: status === 'playing' && currentMoveIndex < moves.length && currentMoveIndex % 2 === 1,
    /** A hint is already showing for this move (asking again reveals the arrow for free). */
    hintShown: hintState > 0,
  };
}
