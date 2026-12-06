import React from 'react';
import { Pressable, StyleSheet, Text, ViewStyle, StyleProp } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { FONTS } from '@/constants/fonts';

const PRESS_SPRING = { mass: 0.4, damping: 14, stiffness: 320 };

/** Soft "squish" press feedback shared by every tappable surface. */
export function usePressScale(pressedScale = 0.96) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return {
    style,
    onPressIn: () => scale.set(withSpring(pressedScale, PRESS_SPRING)),
    onPressOut: () => scale.set(withSpring(1, PRESS_SPRING)),
  };
}

interface AnimatedButtonProps {
  onPress: () => void;
  title?: string;
  color?: string;
  textColor?: string;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
  children?: React.ReactNode;
}

export function AnimatedButton({
  onPress,
  title,
  color = '#f7c948',
  textColor = '#1a1f2e',
  style,
  borderRadius = 999,
  children,
}: AnimatedButtonProps) {
  const press = usePressScale();

  return (
    <Pressable onPress={onPress} onPressIn={press.onPressIn} onPressOut={press.onPressOut} style={style}>
      <Animated.View style={[styles.button, { backgroundColor: color, borderRadius }, press.style]}>
        {children ? children : <Text style={[styles.text, { color: textColor }]}>{title}</Text>}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    height: '100%',
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 16,
    fontFamily: FONTS.extrabold,
  },
});
