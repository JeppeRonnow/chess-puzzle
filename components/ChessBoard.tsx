import React from 'react';
import { View, Dimensions, Pressable, Platform } from 'react-native';
import Svg, { G, Rect, Circle, Text as SvgText, Path } from 'react-native-svg';
import { Image } from 'expo-image';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, runOnJS, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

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

const BOARD_THEMES: Record<string, any> = {
  candy: { l: '#ffe8f0', d: '#ff7ab0', lm: '#fff0a0', dm: '#ffc85a', hint: '#4a7bff', error: '#ff5a5a' },
};

interface ChessBoardProps {
  fen?: string;
  theme?: string;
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
  showCoords?: boolean;
  pieceShadow?: boolean;
}

const DraggablePiece = ({ r, c, piece, sq, flip, onPieceSelect, onPieceDrop }: any) => {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isDragging = useSharedValue(false);

  const handleDropJS = (dropR: number, dropC: number) => {
    const logicalFromR = flip ? 7 - r : r;
    const logicalFromC = flip ? 7 - c : c;
    const logicalToR = flip ? 7 - dropR : dropR;
    const logicalToC = flip ? 7 - dropC : dropC;

    // Trigger haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    let success = false;
    if (onPieceDrop) {
      success = onPieceDrop(logicalFromR, logicalFromC, logicalToR, logicalToC);
    }
    
    if (success) {
      // Smoothly animate to target visual position
      translateX.value = withTiming((dropC - c) * sq, { duration: 150 });
      translateY.value = withTiming((dropR - r) * sq, { duration: 150 });
    } else {
      // Smoothly spring back to origin
      translateX.value = withSpring(0, { mass: 0.5, stiffness: 250, damping: 20 });
      translateY.value = withSpring(0, { mass: 0.5, stiffness: 250, damping: 20 });
    }
  };

  const pan = Gesture.Pan()
    .onBegin(() => {
      isDragging.value = true;
    })
    .onUpdate((e) => {
      translateX.value = e.translationX;
      translateY.value = e.translationY;
    })
    .onEnd((e) => {
      const dropX = c * sq + e.translationX + sq / 2;
      const dropY = r * sq + e.translationY + sq / 2;
      const dropC = Math.floor(dropX / sq);
      const dropR = Math.floor(dropY / sq);

      if (dropR !== r || dropC !== c) {
        runOnJS(handleDropJS)(dropR, dropC);
      } else {
        translateX.value = withSpring(0, { mass: 0.5, stiffness: 250, damping: 20 });
        translateY.value = withSpring(0, { mass: 0.5, stiffness: 250, damping: 20 });
      }
    })
    .onFinalize(() => {
      isDragging.value = false;
    });

  const tap = Gesture.Tap()
    .onBegin(() => {
      if (onPieceSelect) {
        const logicalR = flip ? 7 - r : r;
        const logicalC = flip ? 7 - c : c;
        runOnJS(onPieceSelect)(logicalR, logicalC);
      }
    });

  const gesture = Gesture.Exclusive(pan, tap);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { scale: withSpring(isDragging.value ? 1.3 : 1) }
      ],
      zIndex: isDragging.value ? 100 : 1,
    };
  });

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[{ 
          position: 'absolute', 
          left: c * sq, 
          top: r * sq, 
          width: sq, 
          height: sq, 
          zIndex: 1,
          ...(Platform.OS === 'web' ? { filter: 'drop-shadow(0px 2px 2px rgba(0,0,0,0.4))' } : {})
        } as any, animatedStyle]}>
        <Image 
          source={PIECE_IMAGES[piece]} 
          style={{ width: sq, height: sq }} 
          contentFit="contain"
          //@ts-ignore
          draggable={false}
          pointerEvents="none"
        />
      </Animated.View>
    </GestureDetector>
  );
};

export default function ChessBoard({
  fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 4 5',
  theme = 'candy',
  size = Dimensions.get('window').width - 40,
  flip = false,
  lastMove = null,
  animatingMove = null,
  wrongSquare,
  hintSquare = null,
  hintMove = null,
  selected = null,
  legalSquares = [],
  onSquareClick,
  onPieceDrop,
  showCoords = true,
  pieceShadow = true,
}: ChessBoardProps) {
  const t = BOARD_THEMES[theme] || BOARD_THEMES.candy;
  const grid = parseFenBoard(fen);
  const sq = size / 8;

  const rows = flip ? [...grid].reverse().map(r => [...r].reverse()) : grid;

  const isLast = (r: number, c: number) => lastMove && lastMove.some(([rr, cc]) => rr === r && cc === c);
  const isWrong = (r: number, c: number) => wrongSquare && wrongSquare[0] === r && wrongSquare[1] === c;
  const isSel = (r: number, c: number) => selected && selected[0] === r && selected[1] === c;
  const isLegal = (r: number, c: number) => legalSquares.some(([rr, cc]) => rr === r && cc === c);

  return (
    <View style={{
      width: size, height: size,
      borderRadius: 8, overflow: 'hidden',
      backgroundColor: t.d,
    }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {rows.map((row, r) => row.map((piece, c) => {
          const logicalR = flip ? 7 - r : r;
          const logicalC = flip ? 7 - c : c;
          const light = (r + c) % 2 === 0;
          const last = isLast(logicalR, logicalC);
          const fill = last ? (light ? t.lm : t.dm) : (light ? t.l : t.d);
          return (
            <G key={`${r}-${c}`}>
              <Rect x={c * sq} y={r * sq} width={sq} height={sq} fill={fill} />
              
              {/* Last move highlight */}
              {last && <Rect x={c * sq} y={r * sq} width={sq} height={sq} fill={t.lm} opacity="0.6" />} 

              {/* Selected square highlight */}
              {isSel(logicalR, logicalC) && (
                <Rect x={c * sq} y={r * sq} width={sq} height={sq}
                  fill={t.hint} opacity="0.5" />
              )}

              {/* Legal move dots */}
              {isLegal(logicalR, logicalC) && !piece && (
                <Circle cx={c * sq + sq / 2} cy={r * sq + sq / 2} r={sq * 0.16}
                  fill={t.hint} opacity="0.5" />
              )}

              {/* Capture corners */}
              {isLegal(logicalR, logicalC) && piece && (() => {
                const cx = c * sq + sq / 2;
                const cy = r * sq + sq / 2;
                const radius = sq * 0.50;
                const cutOutPath = `M ${c * sq} ${r * sq} h ${sq} v ${sq} h ${-sq} Z M ${cx} ${cy - radius} a ${radius} ${radius} 0 1 0 0 ${radius * 2} a ${radius} ${radius} 0 1 0 0 ${-radius * 2} Z`;
                return <Path d={cutOutPath} fill={t.hint} opacity="0.4" fillRule="evenodd" />;
              })()}

              {/* Wrong move pulse (red) */}
              {isWrong(logicalR, logicalC) && (
                <>
                  <Rect x={c * sq} y={r * sq} width={sq} height={sq} fill={t.error} opacity="0.6" />
                  <Rect x={c * sq + 4} y={r * sq + 4} width={sq - 8} height={sq - 8} 
                    fill="none" stroke={t.error} strokeWidth="4" rx="4" />
                </>
              )}

              {/* Hint Square */}
              {hintSquare && hintSquare[0] === logicalR && hintSquare[1] === logicalC && (
                <Rect x={c * sq} y={r * sq} width={sq} height={sq} fill="#4ade80" opacity="0.4" />
              )}

              {showCoords && c === 0 && (
                <SvgText x={c * sq + 4} y={r * sq + 14}
                  fontSize={12} fontWeight="900"
                  fontFamily='"Nunito", "SF Pro Rounded", -apple-system, sans-serif'
                  fill={light ? t.d : t.l} opacity="0.9">
                  {flip ? (r + 1) : (8 - r)}
                </SvgText>
              )}

              {showCoords && r === 7 && (
                <SvgText x={c * sq + sq - 10} y={r * sq + sq - 4}
                  fontSize={12} fontWeight="900"
                  fontFamily='"Nunito", "SF Pro Rounded", -apple-system, sans-serif'
                  fill={light ? t.d : t.l} opacity="0.9">
                  {flip ? 'hgfedcba'[c] : 'abcdefgh'[c]}
                </SvgText>
              )}
            </G>
          );
        }))}

        {/* Hint Arrow */}
        {hintMove && (() => {
          const [fromR, fromC] = hintMove[0];
          const [toR, toC] = hintMove[1];
          const visualFromR = flip ? 7 - fromR : fromR;
          const visualFromC = flip ? 7 - fromC : fromC;
          const visualToR = flip ? 7 - toR : toR;
          const visualToC = flip ? 7 - toC : toC;
          
          const x1 = visualFromC * sq + sq / 2;
          const y1 = visualFromR * sq + sq / 2;
          const x2 = visualToC * sq + sq / 2;
          const y2 = visualToR * sq + sq / 2;
          
          // Calculate arrow head points
          const angle = Math.atan2(y2 - y1, x2 - x1);
          const headLength = sq * 0.3;
          const px1 = x2 - headLength * Math.cos(angle - Math.PI / 6);
          const py1 = y2 - headLength * Math.sin(angle - Math.PI / 6);
          const px2 = x2 - headLength * Math.cos(angle + Math.PI / 6);
          const py2 = y2 - headLength * Math.sin(angle + Math.PI / 6);

          return (
            <G opacity="0.6">
              <Path 
                d={`M ${x1} ${y1} L ${x2} ${y2}`} 
                stroke="#4ade80" 
                strokeWidth={sq * 0.15} 
                strokeLinecap="round"
              />
              <Path 
                d={`M ${x2} ${y2} L ${px1} ${py1} L ${px2} ${py2} Z`} 
                fill="#4ade80" 
              />
            </G>
          );
        })()}
      </Svg>

      {/* Invisible Touch Grid overlaying SVG */}
      <View style={{ position: 'absolute', top: 0, left: 0, width: size, height: size, flexDirection: 'column' }}>
        {rows.map((row, r) => (
          <View key={`row-${r}`} style={{ flexDirection: 'row', height: sq }}>
            {row.map((_, c) => {
              const logicalR = flip ? 7 - r : r;
              const logicalC = flip ? 7 - c : c;
              return (
                <Pressable
                  key={`sq-${r}-${c}`}
                  style={{ width: sq, height: sq }}
                  onPressIn={() => onSquareClick && onSquareClick(logicalR, logicalC)}
                />
              );
            })}
          </View>
        ))}
      </View>

      {/* Render pieces on top of the SVG board so they can be dragged using Gesture Handler */}
      {rows.map((row, r) => row.map((piece, c) => piece ? (
        <DraggablePiece
          key={`${r}-${c}-${piece}`}
          r={r}
          c={c}
          piece={piece}
          sq={sq}
          flip={flip}
          onPieceSelect={onSquareClick}
          onPieceDrop={onPieceDrop}
        />
      ) : null))}
    </View>
  );
}
