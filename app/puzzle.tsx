import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Platform, Pressable } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import ChessBoard from '@/components/ChessBoard';
import { FontAwesome5 } from '@expo/vector-icons';
import { AnimatedButton } from '@/components/AnimatedButton';
import { usePuzzleEngine } from '@/hooks/usePuzzleEngine';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const V3 = {
  bg: '#ffffff',
  card: '#ffffff',
  ink: '#1a1f2e',
  mute: '#6b7088',
  yellow: '#f7c948',
  teal: '#14b8a6',
  orange: '#f97849',
  red: '#ff5a5a',
  grayBg: '#f2f2f2',
  darkBg: '#1e2434',
};

const PUZZLES = [
  {
    fen: '1k1r4/pp3pp1/2p1p3/4b3/P3n1P1/8/KPP2PN1/3rBR1R b - - 2 31',
    moves: 'b8c7 e1a5 b7b6 f1d1',
    rating: 998,
    difficulty: 'EASY',
  },
  {
    fen: 'q3k1nr/1pp1nQpp/3p4/1P2p3/4P3/B1PP1b2/B5PP/5K2 b k - 0 17',
    moves: 'e8d7 a2e6 d7d8 f7f8',
    rating: 1760,
    difficulty: 'MEDIUM',
  },
  {
    fen: 'Q1b2r1k/p2np2p/5bp1/q7/5P2/4B3/PPP3PP/2KR1B1R w - - 1 17',
    moves: 'd1d7 a5e1 d7d1 e1e3 c1b1 e3b6',
    rating: 2235,
    difficulty: 'HARD',
  },
  {
    fen: 'r3r1k1/p4ppp/2p2n2/1p6/3P1qb1/2NQR3/PPB2PP1/R1B3K1 w - - 5 18',
    moves: 'e3g3 e8e1 g1h2 e1c1 a1c1 f4h6 h2g1 h6c1',
    rating: 2671,
    difficulty: 'EXPERT',
  }
];

function WrongMoveModal({ visible, onRetry, onSolution }: any) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(50);

  React.useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: 300 });
      translateY.value = withSpring(0, { mass: 0.5, damping: 12, stiffness: 200 });
    } else {
      opacity.value = withTiming(0, { duration: 200 });
      translateY.value = withTiming(50, { duration: 200 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value, transform: [{ translateY: translateY.value }] }));

  if (!visible) return null;

  return (
    <View style={styles.modalOverlay}>
      <Animated.View style={[styles.modalContent, animatedStyle]}>
        <View style={styles.modalIconContainer}>
          <FontAwesome5 name="times-circle" size={48} color={V3.red} />
        </View>
        <Text style={styles.modalTitle}>Wrong move!</Text>
        <Text style={styles.modalSubtitle}>That wasn&apos;t the best move. Want to try again?</Text>
        <View style={styles.modalActions}>
          <AnimatedButton title="Retry" onPress={onRetry} color={V3.teal} shadowColor="rgba(20,184,166,0.3)" textColor="#fff" style={styles.modalBtn} borderRadius={16} />
          <AnimatedButton title="See Solution" onPress={onSolution} color={V3.yellow} shadowColor="rgba(247,201,72,0.3)" textColor={V3.ink} style={styles.modalBtn} borderRadius={16} />
        </View>
      </Animated.View>
    </View>
  );
}

export default function PuzzleScreen() {
  const [currentPuzzleIndex, setCurrentPuzzleIndex] = useState(0);
  const [failedPuzzles, setFailedPuzzles] = useState<boolean[]>(new Array(PUZZLES.length).fill(false));
  const puzzle = PUZZLES[currentPuzzleIndex];

  const {
    fen,
    status,
    wrongSquare,
    lastMove,
    selectedSquare,
    legalMoves,
    handleSquareClick,
    handleUserMove,
    retry,
    showSolution,
    stepBackward,
    stepForward,
    timeElapsed,
    hintSquare,
    hintMove,
    getHint,
  } = usePuzzleEngine(puzzle.fen, puzzle.moves);

  useEffect(() => {
    if (status === 'failed' || status === 'wrong') {
      setFailedPuzzles((prev) => {
        const next = [...prev];
        next[currentPuzzleIndex] = true;
        return next;
      });
    }
  }, [status, currentPuzzleIndex]);

  // Convert algebraic square (e.g. 'e4') to [r, c] for the ChessBoard component
  const squareToCoords = (sq: string): [number, number] => {
    const file = sq.charCodeAt(0) - 97;
    const rank = 8 - parseInt(sq[1], 10);
    return [rank, file];
  };

  const lastMoveCoords = lastMove ? [squareToCoords(lastMove[0]), squareToCoords(lastMove[1])] as [[number, number], [number, number]] : null;
  const wrongCoords = wrongSquare ?? undefined;

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const isUserBlack = puzzle.fen.split(' ')[1] === 'w';
  const currentTurnText = fen.split(' ')[1] === 'w' ? 'White to move' : 'Black to move';

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>

        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <FontAwesome5 name="chevron-left" size={16} color={V3.ink} />
          </Pressable>

          <View style={styles.titleContainer}>
            <Text style={styles.levelLabel}>{puzzle.difficulty} • {puzzle.rating}</Text>
            <Text style={styles.titleText}>Puzzle {currentPuzzleIndex + 1} of {PUZZLES.length}</Text>
          </View>

          <View style={styles.streakBadge}>
            <Text style={styles.streakEmoji}>🔥</Text>
            <Text style={styles.streakText}>12</Text>
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          {PUZZLES.map((_, i) => {
            const isFailed = failedPuzzles[i];
            const isCompleted = i < currentPuzzleIndex || (i === currentPuzzleIndex && status === 'solved');
            const isCurrent = i === currentPuzzleIndex && status !== 'solved';
            
            let segmentColor = V3.grayBg;
            if (isFailed) {
              segmentColor = V3.red;
            } else if (isCompleted) {
              segmentColor = V3.teal;
            } else if (isCurrent) {
              segmentColor = V3.yellow;
            }

            return (
              <View
                key={i}
                style={[
                  styles.progressSegment,
                  { backgroundColor: segmentColor }
                ]}
              />
            );
          })}
        </View>

        {/* Status Pills */}
        <View style={styles.statusRow}>
          <View style={styles.timerPill}>
            <FontAwesome5 name="stopwatch" size={14} color={V3.ink} />
            <Text style={styles.timerText}>{formatTime(timeElapsed)}</Text>
          </View>
          <View style={styles.turnPill}>
            <FontAwesome5 name="arrow-down" size={12} color="#ffffff" />
            <Text style={styles.turnText}>{currentTurnText}</Text>
          </View>
        </View>

        {/* Board Container */}
        <View style={styles.boardWrapper}>
          <ChessBoard
            key={currentPuzzleIndex}
            fen={fen}
            theme="candy"
            flip={isUserBlack}
            playerColor={isUserBlack ? 'b' : 'w'}
            interactive={status === 'playing'}
            lastMove={lastMoveCoords}
            selected={selectedSquare}
            legalSquares={legalMoves}
            onSquareClick={handleSquareClick}
            onPieceDrop={handleUserMove}
            wrongSquare={wrongCoords}
            hintSquare={hintSquare}
            hintMove={hintMove}
          />
        </View>

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          {status === 'solved' ? (
            <View style={styles.solvedContainer}>
              <View style={styles.navRow}>
                <View style={styles.actionBtnWrapper}>
                  <AnimatedButton
                    onPress={stepBackward}
                    color={V3.teal}
                    shadowColor="rgba(20, 184, 166, 0.4)"
                    style={styles.actionBtn}
                    borderRadius={16}
                  >
                    <View style={styles.btnContent}>
                      <FontAwesome5 name="backward" size={16} color="#ffffff" style={styles.btnIcon} />
                      <Text style={[styles.btnText, { color: '#ffffff' }]}>Back</Text>
                    </View>
                  </AnimatedButton>
                </View>
                
                <View style={styles.actionBtnWrapper}>
                  <AnimatedButton
                    onPress={stepForward}
                    color={V3.teal}
                    shadowColor="rgba(20, 184, 166, 0.4)"
                    style={styles.actionBtn}
                    borderRadius={16}
                  >
                    <View style={styles.btnContent}>
                      <Text style={[styles.btnText, { color: '#ffffff' }]}>Next</Text>
                      <FontAwesome5 name="forward" size={16} color="#ffffff" style={styles.btnIcon} />
                    </View>
                  </AnimatedButton>
                </View>
              </View>

              <View style={styles.nextPuzzleWrapper}>
                <AnimatedButton
                  onPress={() => {
                    if (currentPuzzleIndex < PUZZLES.length - 1) {
                      setCurrentPuzzleIndex(prev => prev + 1);
                    } else {
                      router.replace('/');
                    }
                  }}
                  color={V3.yellow}
                  shadowColor="rgba(247, 201, 72, 0.4)"
                  style={styles.actionBtn}
                  borderRadius={16}
                >
                  <View style={styles.btnContent}>
                    <Text style={[styles.btnText, { color: V3.ink, fontSize: 18 }]}>
                      {currentPuzzleIndex < PUZZLES.length - 1 ? 'Next Puzzle' : 'Finish Session'}
                    </Text>
                    <FontAwesome5 name="arrow-right" size={16} color={V3.ink} style={styles.btnIcon} />
                  </View>
                </AnimatedButton>
              </View>
            </View>
          ) : (
            <View style={styles.navRow}>
              <View style={styles.actionBtnWrapper}>
                <AnimatedButton
                  onPress={getHint}
                  color={V3.yellow}
                  shadowColor="rgba(247, 201, 72, 0.4)"
                  style={styles.actionBtn}
                  borderRadius={16}
                >
                  <View style={styles.btnContent}>
                    <FontAwesome5 name="lightbulb" size={16} color={V3.ink} solid style={styles.btnIcon} />
                    <Text style={[styles.btnText, { color: V3.ink }]}>Hint</Text>
                  </View>
                </AnimatedButton>
              </View>

              <View style={styles.actionBtnWrapper}>
                <AnimatedButton
                  onPress={() => {}}
                  color={V3.orange}
                  shadowColor="rgba(249, 120, 73, 0.4)"
                  style={styles.actionBtn}
                  borderRadius={16}
                >
                  <View style={styles.btnContent}>
                    <FontAwesome5 name="forward" size={16} color="#ffffff" style={styles.btnIcon} />
                    <Text style={[styles.btnText, { color: '#ffffff' }]}>Skip</Text>
                  </View>
                </AnimatedButton>
              </View>

              <View style={styles.actionBtnWrapper}>
                <AnimatedButton
                  onPress={showSolution}
                  color="#ffffff"
                  shadowColor="rgba(26,23,48,0.1)"
                  style={[styles.actionBtn, styles.solveBtnBorder]}
                  borderRadius={16}
                >
                  <View style={styles.btnContent}>
                    <FontAwesome5 name="flag" size={16} color={V3.ink} style={styles.btnIcon} />
                    <Text style={[styles.btnText, { color: V3.ink }]}>Solve</Text>
                  </View>
                </AnimatedButton>
              </View>
            </View>
          )}
        </View>

        {/* Wrong Move Modal */}
        <WrongMoveModal visible={status === 'wrong'} onRetry={retry} onSolution={showSolution} />

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: V3.bg,
    paddingTop: Platform.OS === 'android' ? 25 : 0,
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: V3.grayBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    alignItems: 'center',
  },
  levelLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: V3.mute,
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  titleText: {
    fontSize: 22,
    fontWeight: '900',
    color: V3.ink,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: V3.yellow,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
  },
  streakEmoji: {
    fontSize: 14,
  },
  streakText: {
    fontSize: 14,
    fontWeight: '900',
    color: V3.ink,
  },
  progressContainer: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: 16,
  },
  progressSegment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 24,
  },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fbf8f1',
    borderWidth: 1,
    borderColor: '#f2eadd',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  timerText: {
    fontSize: 15,
    fontWeight: '800',
    color: V3.ink,
  },
  turnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: V3.darkBg,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
  },
  turnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
  boardWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 30,
    marginTop: 10,
    shadowColor: 'rgba(26,23,48,0.15)',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 10,
  },
  bottomActions: {
    paddingBottom: 40,
    paddingTop: 10,
  },
  solvedContainer: {
    width: '100%',
    gap: 12,
  },
  navRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  actionBtnWrapper: {
    flex: 1,
    height: 72,
    position: 'relative',
  },
  nextPuzzleWrapper: {
    width: '100%',
    height: 72,
  },
  actionBtn: {
    width: '100%',
    height: '100%',
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  btnIcon: {
    opacity: 0.9,
  },
  btnText: {
    fontSize: 16,
    fontWeight: '900',
  },
  solveBtnBorder: {
    borderWidth: 2,
    borderColor: V3.grayBg,
  },
  adBadge: {
    position: 'absolute',
    top: -8,
    right: 10,
    backgroundColor: V3.darkBg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    zIndex: 10,
  },
  adText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  // Modal Styles
  modalOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(26, 23, 48, 0.4)',
    justifyContent: 'flex-end',
    zIndex: 100,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 32,
    alignItems: 'center',
    shadowColor: 'rgba(26,23,48,0.25)',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 10,
  },
  modalIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 90, 90, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: V3.ink,
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: V3.mute,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalBtn: {
    flex: 1,
    height: 56,
  },
});
