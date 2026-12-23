import { useCallback, useEffect } from 'react';
import { Pressable } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

/** Pressable whose style can include Reanimated animated styles. */
export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Short, quiet motion: nothing in NutriX animates for longer than this. */
export const MOTION_MS = 180;

const PRESS_SPRING = { damping: 18, stiffness: 420, mass: 0.6 } as const;

/**
 * Press feedback: a slight scale-down while the finger is down, springing back on release. With "reduce motion"
 * on, nothing moves (the pressed colour still changes), per WCAG 2.3.3.
 */
export function usePressScale(amount = 0.97) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const onPressIn = useCallback(() => {
    // `.set()` rather than `.value =`: the React Compiler treats hook results as read-only.
    if (!reduced) scale.set(withSpring(amount, PRESS_SPRING));
  }, [reduced, scale, amount]);
  const onPressOut = useCallback(() => {
    if (!reduced) scale.set(withSpring(1, PRESS_SPRING));
  }, [reduced, scale]);
  return { style, onPressIn, onPressOut };
}

/** A 0–1 value that animates to `target` (instantly with reduce motion). For bar fills and rings. */
export function useAnimatedFraction(target: number) {
  const reduced = useReducedMotion();
  const value = useSharedValue(reduced ? target : 0);
  useEffect(() => {
    value.set(reduced ? target : withTiming(target, { duration: MOTION_MS * 3 }));
  }, [reduced, target, value]);
  return value;
}

export { useReducedMotion };
