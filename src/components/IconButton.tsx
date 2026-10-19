import React from 'react';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import { Icon, IconName } from './Icon';
import { haptic } from '../utils/haptics';

interface Props {
  name: IconName;
  color: string;
  onPress: () => void;
  size?: number;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  hapticFeedback?: 'tap' | 'selection' | 'none';
}

/** Icon-only button with a 44pt tap target and a subtle press state. */
export function IconButton({
  name,
  color,
  onPress,
  size = 22,
  accessibilityLabel,
  style,
  hapticFeedback = 'selection',
}: Props) {
  return (
    <Pressable
      onPress={() => {
        if (hapticFeedback !== 'none') haptic[hapticFeedback]();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={({ pressed }) => [
        { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
        { opacity: pressed ? 0.45 : 1 },
        style,
      ]}
    >
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}
