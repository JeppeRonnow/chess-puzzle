import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Platform, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import ChessBoard from '@/components/ChessBoard';
import { FontAwesome5 } from '@expo/vector-icons';
import { AnimatedButton } from '@/components/AnimatedButton';
import { usePuzzleEngine } from '@/hooks/usePuzzleEngine';
import { LEVELS, dailyPuzzle, isLevelId, pickSession, type Puzzle } from '@/constants/levels';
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

type PuzzleResult = 'solved' | 'failed' | 'skipped';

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
          <AnimatedButton title="Retry" onPress={onRetry} color={V3.teal} textColor="#fff" style={styles.modalBtn} borderRadius={16} />
          <AnimatedButton title="See Solution" onPress={onSolution} color={V3.yellow} textColor={V3.ink} style={styles.modalBtn} borderRadius={16} />
        </View>
      </Animated.View>
    </View>
  );
}

export default function PuzzleScreen() {
  const params = useLocalSearchParams<{ level?: string; mode?: string }>();
  const isDaily = params.mode === 'daily';
  const level = isLevelId(params.level) ? params.level : 'beginner';
  // Picked once per visit: a random session from the chosen level, or today's puzzle.
  const [session] = useState<Puzzle[]>(() => (isDaily ? [dailyPuzzle()] : pickSession(level)));
  const [currentPuzzleIndex, setCurrentPuzzleIndex] = useState(0);
  const [results, setResults] = useState<(PuzzleResult | undefined)[]>(() => session.map(() => undefined));
  const puzzle = session[currentPuzzleIndex];
  const isLastPuzzle = currentPuzzleIndex >= session.length - 1;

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

  const setResult = (index: number, result: PuzzleResult) =>
    setResults(prev => {
      // A puzzle you got wrong stays marked as failed even if you retry and solve it.
      if (prev[index] === 'failed') return prev;
      const next = [...prev];
      next[index] = result;
      return next;
    });

  // Record the outcome when the engine's status changes (React's "adjust state on change" pattern).
  const [seenStatus, setSeenStatus] = useState({ status, index: currentPuzzleIndex });
  if (seenStatus.status !== status || seenStatus.index !== currentPuzzleIndex) {
    setSeenStatus({ status, index: currentPuzzleIndex });
    if (status === 'failed' || status === 'wrong') setResult(currentPuzzleIndex, 'failed');
    else if (status === 'solved') setResult(currentPuzzleIndex, 'solved');
  }

  const goToNextPuzzle = () => {
    if (isLastPuzzle) router.replace('/');
    else setCurrentPuzzleIndex(i => i + 1);
  };

  const skipPuzzle = () => {
    setResult(currentPuzzleIndex, 'skipped');
    goToNextPuzzle();
  };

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
            <Text style={styles.levelLabel}>
              {isDaily ? 'DAILY' : LEVELS[level].title.toUpperCase()} • {puzzle.rating}
            </Text>
            <Text style={styles.titleText}>
              {isDaily ? 'Mate in 3' : `Puzzle ${currentPuzzleIndex + 1} of ${session.length}`}
            </Text>
          </View>

          <View style={styles.streakBadge}>
            <Text style={styles.streakEmoji}>🔥</Text>
            <Text style={styles.streakText}>12</Text>
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          {session.map((_, i) => {
            const result = results[i];
            let segmentColor = V3.grayBg;
            if (result === 'failed') segmentColor = V3.red;
            else if (result === 'skipped') segmentColor = V3.orange;
            else if (result === 'solved') segmentColor = V3.teal;
            else if (i === currentPuzzleIndex) segmentColor = V3.yellow;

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
                  onPress={goToNextPuzzle}
                  color={V3.yellow}
                  style={styles.actionBtn}
                  borderRadius={16}
                >
                  <View style={styles.btnContent}>
                    <Text style={[styles.btnText, { color: V3.ink, fontSize: 18 }]}>
                      {!isLastPuzzle ? 'Next Puzzle' : isDaily ? 'Done' : 'Finish Session'}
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
                  onPress={skipPuzzle}
                  color={V3.orange}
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
    boxShadow: '0px -6px 30px rgba(26,23,48,0.10), 0px -1px 3px rgba(26,23,48,0.05)',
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
