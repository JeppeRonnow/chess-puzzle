import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Platform, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import ChessBoard from '@/components/ChessBoard';
import { FontAwesome5 } from '@expo/vector-icons';
import { AnimatedButton } from '@/components/AnimatedButton';
import { usePuzzleEngine } from '@/hooks/usePuzzleEngine';
import { LEVELS, PuzzleDeck, ROUND_LENGTH, dailyPuzzle, isLevelId, type Puzzle } from '@/constants/levels';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { FONTS } from '@/constants/fonts';
import {
  AD_HINTS,
  AD_LIVES,
  MAX_LIVES,
  addHints,
  addLives,
  hintsLeft,
  livesNow,
  loseLife,
  playedIds,
  recordPuzzle,
  spendHint,
  useProgress,
  type Outcome,
} from '@/lib/progress';
import { showRewardedAd } from '@/lib/ads';

const V3 = {
  bg: '#ffffff',
  card: '#ffffff',
  ink: '#1a1f2e',
  mute: '#6b7088',
  yellow: '#f7c948',
  violet: '#6C4CF5',
  lavender: '#efebfe',
  orange: '#f97849',
  red: '#ff5a5a',
  grayBg: '#f2f2f2',
  darkBg: '#1e2434',
};

type PuzzleResult = 'solved' | 'failed' | 'skipped';

/** Current time, ticking every second while `active` (for the life refill countdown). */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function PuzzleScreen() {
  const params = useLocalSearchParams<{ level?: string; mode?: string }>();
  const isDaily = params.mode === 'daily';
  const level = isLevelId(params.level) ? params.level : 'beginner';
  // Levels are endless: the deck keeps dealing puzzles from the level's rating band
  // (no repeats until you've seen them all). The daily mode is a single puzzle.
  const [deck] = useState(() => new PuzzleDeck(level, playedIds(level)));
  const [puzzles, setPuzzles] = useState<Puzzle[]>(() => (isDaily ? [dailyPuzzle()] : deck.draw()));
  const [currentPuzzleIndex, setCurrentPuzzleIndex] = useState(0);
  const [results, setResults] = useState<(PuzzleResult | undefined)[]>([]);
  const puzzle = puzzles[currentPuzzleIndex];
  const isLastPuzzle = isDaily;
  // The progress bar shows the current round of ROUND_LENGTH puzzles.
  const roundStart = isDaily ? 0 : currentPuzzleIndex - (currentPuzzleIndex % ROUND_LENGTH);
  const roundSize = isDaily ? 1 : ROUND_LENGTH;
  const progress = useProgress();
  const now = useNow(progress.lives.count < MAX_LIVES);
  const { lives, nextInMs } = livesNow(progress, now);
  const hints = hintsLeft(progress);

  // Saved outcome per puzzle index (so a puzzle is only recorded once) and the XP it earned.
  const [finished, setFinished] = useState<Record<number, { outcome: Outcome; xp: number }>>({});
  const finish = (outcome: Outcome) => {
    if (finished[currentPuzzleIndex]) return;
    const xp = recordPuzzle(isDaily ? 'daily' : level, puzzle.id, outcome);
    setFinished(prev => ({ ...prev, [currentPuzzleIndex]: { outcome, xp } }));
  };
  const earnedXp = finished[currentPuzzleIndex]?.xp ?? 0;

  const {
    fen,
    status,
    wrongSquare,
    lastMove,
    selectedSquare,
    legalMoves,
    handleSquareClick,
    handleUserMove,
    mistakes,
    tryAgain,
    showSolution,
    stepBackward,
    stepForward,
    timeElapsed,
    hintSquare,
    hintMove,
    getHint,
    canHint,
    hintShown,
  } = usePuzzleEngine(puzzle.fen, puzzle.moves, { onFinish: finish, onMistake: loseLife });

  // Out of lives: the board locks until a life refills or the user watches an ad.
  const outOfLives = lives === 0 && (status === 'playing' || status === 'wrong');

  const onHint = async () => {
    if (!canHint) return;
    if (hintShown || spendHint()) {
      getHint(); // the second press on the same move (the arrow) is free
      return;
    }
    if (!(await showRewardedAd())) return;
    addHints(AD_HINTS);
    if (spendHint()) getHint();
  };

  const watchAdForLives = async () => {
    if (await showRewardedAd()) addLives(AD_LIVES);
  };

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
    // Wrong move or asking for the solution both count as a miss.
    if (status === 'wrong' || status === 'showing_solution') setResult(currentPuzzleIndex, 'failed');
    else if (status === 'solved') setResult(currentPuzzleIndex, 'solved');
  }

  const goToNextPuzzle = () => {
    if (isLastPuzzle) {
      router.replace('/');
      return;
    }
    if (currentPuzzleIndex + 1 >= puzzles.length) {
      const more = deck.draw(); // drawn here, not inside the updater, so it runs once
      setPuzzles(prev => [...prev, ...more]);
    }
    setCurrentPuzzleIndex(i => i + 1);
  };

  const skipPuzzle = () => {
    setResult(currentPuzzleIndex, 'skipped');
    if (!isDaily) finish('skipped'); // skipping the daily just leaves it for later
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

  // A quick sideways shake of the board on every wrong move.
  const shakeX = useSharedValue(0);
  useEffect(() => {
    if (mistakes === 0) return;
    const t = (to: number) => withTiming(to, { duration: 55 });
    shakeX.set(withSequence(t(-9), t(8), t(-6), t(4), t(0)));
  }, [mistakes, shakeX]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.get() }] }));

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
              {isDaily ? 'Mate in 3' : `Puzzle ${currentPuzzleIndex + 1}`}
            </Text>
          </View>

          <View style={[styles.streakBadge, styles.livesBadge, lives === 0 && styles.livesEmpty]}>
            <Text style={styles.streakEmoji}>❤️</Text>
            <Text style={styles.streakText}>{lives}</Text>
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          {Array.from({ length: roundSize }, (_, k) => {
            const i = roundStart + k;
            const result = results[i];
            let segmentColor = V3.grayBg;
            if (result === 'failed') segmentColor = V3.red;
            else if (result === 'skipped') segmentColor = V3.orange;
            else if (result === 'solved') segmentColor = V3.violet;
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
          {status === 'solved' ? (
            <View style={[styles.turnPill, styles.solvedPill]}>
              <FontAwesome5 name="check" size={12} color="#ffffff" />
              <Text style={styles.turnText}>
                {finished[currentPuzzleIndex]?.outcome === 'failed' ? 'Solution' : 'Solved'}
                {earnedXp > 0 ? ` · +${earnedXp} XP` : ''}
              </Text>
            </View>
          ) : tryAgain ? (
            <View style={[styles.turnPill, styles.tryAgainPill]}>
              <FontAwesome5 name="redo" size={12} color="#ffffff" />
              <Text style={styles.turnText}>Not that one, try again</Text>
            </View>
          ) : (
            <View style={styles.turnPill}>
              <FontAwesome5 name="arrow-down" size={12} color="#ffffff" />
              <Text style={styles.turnText}>{currentTurnText}</Text>
            </View>
          )}
        </View>

        {/* Board Container */}
        <Animated.View style={[styles.boardWrapper, shakeStyle]}>
          <ChessBoard
            key={currentPuzzleIndex}
            fen={fen}
            theme="sage"
            flip={isUserBlack}
            playerColor={isUserBlack ? 'b' : 'w'}
            interactive={status === 'playing' && !outOfLives}
            lastMove={lastMoveCoords}
            selected={selectedSquare}
            legalSquares={legalMoves}
            // `interactive` only stops dragging; taps need blocking too while out of lives.
            onSquareClick={outOfLives ? undefined : handleSquareClick}
            onPieceDrop={outOfLives ? undefined : handleUserMove}
            wrongSquare={wrongCoords}
            hintSquare={hintSquare}
            hintMove={hintMove}
          />
        </Animated.View>

        {/* Bottom Actions */}
        <View style={styles.bottomActions}>
          {status === 'solved' ? (
            <View style={styles.navRow}>
              <View style={styles.actionBtnWrapper}>
                <AnimatedButton onPress={stepBackward} color={V3.violet} style={styles.actionBtn} borderRadius={16}>
                  <FontAwesome5 name="step-backward" size={18} color="#ffffff" accessibilityLabel="Previous move" />
                </AnimatedButton>
              </View>

              <View style={styles.actionBtnWrapper}>
                <AnimatedButton onPress={stepForward} color={V3.violet} style={styles.actionBtn} borderRadius={16}>
                  <FontAwesome5 name="step-forward" size={18} color="#ffffff" accessibilityLabel="Next move" />
                </AnimatedButton>
              </View>

              <View style={styles.nextPuzzleWrapper}>
                <AnimatedButton onPress={goToNextPuzzle} color={V3.yellow} style={styles.actionBtn} borderRadius={16}>
                  <View style={styles.btnContent}>
                    <Text style={[styles.btnText, { color: V3.ink, fontSize: 18 }]}>
                      {isDaily ? 'Done' : 'Next Puzzle'}
                    </Text>
                    <FontAwesome5 name="arrow-right" size={16} color={V3.ink} style={styles.btnIcon} />
                  </View>
                </AnimatedButton>
              </View>
            </View>
          ) : outOfLives ? (
            <View style={styles.navRow}>
              <View style={styles.outOfLivesInfo}>
                <Text style={styles.outOfLivesTitle}>Out of lives</Text>
                <Text style={styles.outOfLivesSub}>
                  {nextInMs !== null ? `Next ❤️ in ${formatCountdown(nextInMs)}` : 'Refilling…'}
                </Text>
              </View>
              <View style={styles.nextPuzzleWrapper}>
                <AnimatedButton onPress={watchAdForLives} color={V3.violet} style={styles.actionBtn} borderRadius={16}>
                  <View style={styles.btnContent}>
                    <FontAwesome5 name="play-circle" size={16} color="#ffffff" solid style={styles.btnIcon} />
                    <Text style={[styles.btnText, { color: '#ffffff' }]}>Watch ad · +{AD_LIVES} ❤️</Text>
                  </View>
                </AnimatedButton>
              </View>
            </View>
          ) : (
            <View style={styles.navRow}>
              <View style={styles.actionBtnWrapper}>
                <AnimatedButton
                  onPress={onHint}
                  color={V3.yellow}
                  style={styles.actionBtn}
                  borderRadius={16}
                >
                  <View style={styles.btnContent}>
                    <FontAwesome5
                      name={hints > 0 || hintShown ? 'lightbulb' : 'play-circle'}
                      size={16}
                      color={V3.ink}
                      solid
                      style={styles.btnIcon}
                    />
                    <Text style={[styles.btnText, { color: V3.ink }]}>Hint</Text>
                    {/* Hints left today; at zero the button plays an ad for more. */}
                    <View style={styles.countPill}>
                      <Text style={styles.countText}>{hints > 0 ? hints : 'Ad'}</Text>
                    </View>
                  </View>
                </AnimatedButton>
              </View>

              <View style={styles.actionBtnWrapper}>
                <AnimatedButton
                  onPress={skipPuzzle}
                  color={V3.lavender}
                  style={styles.actionBtn}
                  borderRadius={16}
                >
                  <View style={styles.btnContent}>
                    <FontAwesome5 name="forward" size={16} color={V3.violet} style={styles.btnIcon} />
                    <Text style={[styles.btnText, { color: V3.violet }]}>Skip</Text>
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
    fontFamily: FONTS.extrabold,
    color: V3.mute,
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  titleText: {
    fontSize: 22,
    fontFamily: FONTS.black,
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
  livesBadge: {
    backgroundColor: '#ffe3e3',
  },
  livesEmpty: {
    opacity: 0.55,
  },
  countPill: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(26,31,46,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 11,
    fontFamily: FONTS.black,
    color: V3.ink,
  },
  outOfLivesInfo: {
    flex: 1.4,
    height: 72,
    justifyContent: 'center',
  },
  outOfLivesTitle: {
    fontSize: 18,
    fontFamily: FONTS.black,
    color: V3.ink,
  },
  outOfLivesSub: {
    fontSize: 14,
    fontFamily: FONTS.bold,
    color: V3.mute,
    marginTop: 2,
  },
  streakEmoji: {
    fontSize: 14,
  },
  streakText: {
    fontSize: 14,
    fontFamily: FONTS.black,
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
    fontFamily: FONTS.extrabold,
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
  solvedPill: {
    backgroundColor: V3.violet,
  },
  tryAgainPill: {
    backgroundColor: V3.red,
  },
  turnText: {
    fontSize: 15,
    fontFamily: FONTS.bold,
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
    flex: 2.4,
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
    fontFamily: FONTS.black,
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
    fontFamily: FONTS.black,
    letterSpacing: 0.5,
  },
});
