import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Chess } from 'chess.js';

const MOVE_ANIMATION_MS = 400;
const AUTO_PLAY_DELAY_MS = 600;
const SOLUTION_MOVE_DELAY_MS = 500;

export function usePuzzleEngine(fen: string, movesUci: string) {
  const moves = useMemo(() => movesUci.split(' '), [movesUci]);
  const [fenState, setFenState] = useState(fen);
  const gameRef = useRef(new Chess(fen));
  const [currentMoveIndex, setCurrentMoveIndex] = useState(0);
  const [status, setStatus] = useState<'playing' | 'failed' | 'wrong' | 'solved' | 'showing_solution'>('playing');
  const [wrongSquare, setWrongSquare] = useState<[number, number] | null>(null);
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [legalMoves, setLegalMoves] = useState<string[]>([]);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [hintState, setHintState] = useState<0 | 1 | 2>(0);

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

  const getPieceCode = useCallback((sq: string) => {
    const p = gameRef.current.get(sq as any);
    if (!p) return 'p';
    return p.color === 'w' ? p.type.toUpperCase() : p.type.toLowerCase();
  }, []);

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
    setStatus('playing');
  }, [fen]);

  const playUci = useCallback((uci: string) => {
    const from = uci.substring(0, 2);
    const to = uci.substring(2, 4);
    const pieceCode = getPieceCode(from);
    const move = gameRef.current.move({ from, to, promotion: 'q' });
    if (!move) return false;
    setFenState(gameRef.current.fen());
    setLastMove([from, to]);
    setSelectedSquare(null);
    setLegalMoves([]);
    return true;
  }, [getPieceCode]);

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

  // Called when user taps a square (click-to-move)
  const handleSquareClick = useCallback((r: number, c: number) => {
    if (status !== 'playing' || currentMoveIndex >= moves.length) return;
    if (currentMoveIndex % 2 !== 1) return; // Not user's turn

    const square = coordsToSquare(r, c);
    const expectedUci = moves[currentMoveIndex];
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

      if (fromSq + toSq === expectedUci) {
        // CORRECT MOVE
        playUci(expectedUci);
        const nextIndex = currentMoveIndex + 1;
        setCurrentMoveIndex(nextIndex);
        setHintState(0);
        if (nextIndex >= moves.length) {
          setStatus('solved');
        }
      } else {
        // Check if it's a legal chess move
        const pieceMoves = gameRef.current.moves({ square: fromSq as any, verbose: true });
        const isLegal = pieceMoves.some(m => (m as any).to === toSq);
        
        if (!isLegal) {
          if (isCurrentPlayerPiece) {
            // Select the newly clicked piece instead of clearing selection
            setSelectedSquare(square);
            const newPieceMoves = gameRef.current.moves({ square: square as any, verbose: true });
            setLegalMoves(newPieceMoves.map(m => (m as any).to));
          } else {
            setSelectedSquare(null);
            setLegalMoves([]);
          }
          return;
        }

        // WRONG MOVE - valid chess move but wrong puzzle move
        gameRef.current.move({ from: fromSq, to: toSq, promotion: 'q' });
        setFenState(gameRef.current.fen());
        setWrongSquare([r, c]);
        setSelectedSquare(null);
        setLegalMoves([]);
        setHintState(0);
        setStatus('failed');
        
        setTimeout(() => {
          setStatus('wrong');
        }, 700);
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
  }, [status, currentMoveIndex, moves, playUci, selectedSquare]);

  // Called when user drags and drops a piece
  const handleUserMove = useCallback((fromR: number, fromC: number, toR: number, toC: number): boolean => {
    if (status !== 'playing' || currentMoveIndex >= moves.length) return false;
    if (currentMoveIndex % 2 !== 1) return false;

    const fromSq = coordsToSquare(fromR, fromC);
    const toSq = coordsToSquare(toR, toC);
    const expectedUci = moves[currentMoveIndex];

    if (fromSq + toSq === expectedUci) {
      // Correct
      playUci(expectedUci);
      const nextIndex = currentMoveIndex + 1;
      setCurrentMoveIndex(nextIndex);
      setHintState(0);
      if (nextIndex >= moves.length) {
        setStatus('solved');
      }
      return true;
    } else {
      const pieceMoves = gameRef.current.moves({ square: fromSq as any, verbose: true });
      const isLegal = pieceMoves.some(m => (m as any).to === toSq);
      
      if (!isLegal) {
        // Illegal drop: piece snaps back, keep it selected so the user can try again.
        return false;
      }

      setWrongSquare([toR, toC]);
      gameRef.current.move({ from: fromSq, to: toSq, promotion: 'q' });
      setFenState(gameRef.current.fen());
      setSelectedSquare(null);
      setLegalMoves([]);
      setHintState(0);
      setStatus('failed');

      setTimeout(() => {
        setStatus('wrong');
      }, 700);

      return true;
    }
  }, [currentMoveIndex, status, moves, playUci]);

  const retry = useCallback(() => {
    resetGame();
    setStatus('playing');
  }, [resetGame]);

  const showSolution = useCallback(() => {
    resetGame();
    setStatus('showing_solution');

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
        g.move({ from, to, promotion: 'q' });
        lastMoveCoords = [from, to];
      }
      gameRef.current = g;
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
      gameRef.current.move({ from, to, promotion: 'q' });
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
    retry,
    showSolution,
    stepBackward,
    stepForward,
    getHint,
  };
}
