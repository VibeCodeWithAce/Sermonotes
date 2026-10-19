import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const enabled = Platform.OS === 'ios' || Platform.OS === 'android';

function safe(fn: () => Promise<void>) {
  if (!enabled) return;
  fn().catch(() => {});
}

/** Small, consistent haptic vocabulary used across the app. */
export const haptic = {
  /** Toggling a control, picking an option */
  selection: () => safe(() => Haptics.selectionAsync()),
  /** Tapping a primary button (compose, verse reference) */
  tap: () => safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Something was added successfully (verse inserted) */
  success: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Before a destructive confirmation */
  warning: () => safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
