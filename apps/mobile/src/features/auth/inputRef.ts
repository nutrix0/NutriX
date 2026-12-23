import type { ComponentRef } from 'react';
import type { TextInput } from 'react-native';

/** Instance type of a TextInput ref (`TextInput` itself is the component type in RN 0.88). */
export type TextInputRef = ComponentRef<typeof TextInput>;
