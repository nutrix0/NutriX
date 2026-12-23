/* global jest */
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// Reanimated has no native part under Jest (and its bundled mock needs one in v4). This covers the API the app
// uses: animations resolve to their final values immediately.
jest.mock('react-native-reanimated', () => {
  const { View, Text, ScrollView, Image } = require('react-native');
  const identity = (v) => v;
  const layout = () => {
    const builder = {
      duration: () => builder,
      delay: () => builder,
      springify: () => builder,
      damping: () => builder,
    };
    return builder;
  };
  const Animated = { View, Text, ScrollView, Image, createAnimatedComponent: identity };
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    useSharedValue: (v) => {
      const sv = { value: v, get: () => sv.value, set: (n) => (sv.value = n) };
      return sv;
    },
    useAnimatedStyle: (fn) => fn(),
    useAnimatedProps: (fn) => fn(),
    useDerivedValue: (fn) => ({ value: fn() }),
    useReducedMotion: () => false,
    withTiming: identity,
    withSpring: identity,
    withDelay: (_d, v) => v,
    withSequence: (...v) => v[v.length - 1],
    interpolate: (v) => v,
    Easing: { out: identity, in: identity, inOut: identity, cubic: identity, quad: identity },
    FadeIn: layout(),
    FadeInDown: layout(),
    FadeOut: layout(),
    ZoomIn: layout(),
    LinearTransition: layout(),
    LayoutAnimationConfig: ({ children }) => children,
  };
});
