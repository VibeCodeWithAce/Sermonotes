import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { ActiveMarks } from './EditorWebView';
import { ThemeColors } from '../types';
import { Icon, IconName } from './Icon';
import { haptic } from '../utils/haptics';

interface Props {
  activeMarks: ActiveMarks;
  colors: ThemeColors;
  onToggleBold: () => void;
  onToggleItalic: () => void;
  onToggleUnderline: () => void;
  onToggleBulletList: () => void;
  onToggleOrderedList: () => void;
}

interface ToolbarButtonProps {
  icon: IconName;
  label: string;
  active: boolean;
  colors: ThemeColors;
  onPress: () => void;
}

function ToolbarButton({ icon, label, active, colors, onPress }: ToolbarButtonProps) {
  return (
    <Pressable
      onPress={() => {
        haptic.selection();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.button,
        active && { backgroundColor: colors.accentLight },
        pressed && { opacity: 0.5 },
      ]}
    >
      <Icon
        name={icon}
        size={20}
        color={active ? colors.accent : colors.text}
        weight={active ? 'semibold' : 'regular'}
      />
    </Pressable>
  );
}

export function EditorToolbar({
  activeMarks,
  colors,
  onToggleBold,
  onToggleItalic,
  onToggleUnderline,
  onToggleBulletList,
  onToggleOrderedList,
}: Props) {
  return (
    <View style={styles.wrapper}>
      <View
        style={[
          styles.pill,
          { backgroundColor: colors.toolbar, borderColor: colors.separator },
        ]}
      >
        <ToolbarButton icon="bold" label="Bold" active={activeMarks.bold} colors={colors} onPress={onToggleBold} />
        <ToolbarButton icon="italic" label="Italic" active={activeMarks.italic} colors={colors} onPress={onToggleItalic} />
        <ToolbarButton icon="underline" label="Underline" active={activeMarks.underline} colors={colors} onPress={onToggleUnderline} />
        <View style={[styles.divider, { backgroundColor: colors.separator }]} />
        <ToolbarButton icon="bulletList" label="Bulleted list" active={activeMarks.bulletList} colors={colors} onPress={onToggleBulletList} />
        <ToolbarButton icon="orderedList" label="Numbered list" active={activeMarks.orderedList} colors={colors} onPress={onToggleOrderedList} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    borderRadius: 26,
    height: 52,
    paddingHorizontal: 8,
    width: '88%',
    maxWidth: 420,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  button: {
    width: 44,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    height: 22,
  },
});
