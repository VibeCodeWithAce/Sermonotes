import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { ActiveMarks } from './EditorWebView';
import { ThemeColors } from '../types';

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
  label: string;
  active: boolean;
  inactiveColor: string;
  onPress: () => void;
  fontStyle?: 'bold' | 'italic' | 'underline';
}

const ACTIVE_BG = 'rgba(201, 168, 108, 0.25)';
const ACTIVE_COLOR = '#C9A86C';

function ToolbarButton({ label, active, inactiveColor, onPress, fontStyle }: ToolbarButtonProps) {
  return (
    <Pressable onPress={onPress} style={[styles.button, active && styles.buttonActive]}>
      <Text
        style={[
          styles.buttonText,
          { color: active ? ACTIVE_COLOR : inactiveColor },
          fontStyle === 'bold' && { fontWeight: '700' },
          fontStyle === 'italic' && { fontStyle: 'italic' },
          fontStyle === 'underline' && { textDecorationLine: 'underline' },
        ]}
      >
        {label}
      </Text>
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
      <View style={[styles.pill, { backgroundColor: colors.toolbar }]}>
        <ToolbarButton label="B" active={activeMarks.bold} inactiveColor={colors.text} onPress={onToggleBold} fontStyle="bold" />
        <ToolbarButton label="I" active={activeMarks.italic} inactiveColor={colors.text} onPress={onToggleItalic} fontStyle="italic" />
        <ToolbarButton label="U" active={activeMarks.underline} inactiveColor={colors.text} onPress={onToggleUnderline} fontStyle="underline" />
        <ToolbarButton label="•" active={activeMarks.bulletList} inactiveColor={colors.text} onPress={onToggleBulletList} />
        <ToolbarButton label="1." active={activeMarks.orderedList} inactiveColor={colors.text} onPress={onToggleOrderedList} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    paddingTop: 7,
    paddingBottom: 7,
    backgroundColor: 'transparent',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    borderRadius: 28,
    height: 56,
    paddingHorizontal: 12,
    width: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonActive: {
    backgroundColor: ACTIVE_BG,
  },
  buttonText: {
    fontSize: 18,
  },
});
