import React from 'react';
import { Pressable, StyleSheet, Text, ViewStyle, StyleProp } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

interface AnimatedButtonProps {
  onPress: () => void;
  title?: string;
  color?: string;
  shadowColor?: string;
  textColor?: string;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
  children?: React.ReactNode;
}

export function AnimatedButton({
  onPress,
  title,
  color = '#f7c948',
  shadowColor = 'rgba(26,23,48,0.15)',
  textColor = '#1a1f2e',
  style,
  borderRadius = 999,
  children,
}: AnimatedButtonProps) {
  const isHovered = useSharedValue(false);
  const isPressed = useSharedValue(false);

  const animatedStyle = useAnimatedStyle(() => {
    const active = isPressed.value || isHovered.value;
    return {
      transform: [
        { translateY: withSpring(active ? 4 : 0, { mass: 0.5, damping: 10, stiffness: 200 }) },
        { scale: withSpring(active ? 0.98 : 1, { mass: 0.5, damping: 10, stiffness: 200 }) },
      ],
      boxShadow: active ? `0px 0px 0px ${shadowColor}` : `0px 4px 0px ${shadowColor}`,
    } as any;
  });

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => (isPressed.value = true)}
      onPressOut={() => (isPressed.value = false)}
      // @ts-ignore
      onHoverIn={() => (isHovered.value = true)}
      onHoverOut={() => (isHovered.value = false)}
      style={style}
    >
      <Animated.View style={[styles.button, { backgroundColor: color, borderRadius }, animatedStyle]}>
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
    fontWeight: '800',
  },
});
