import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  ActionSheetIOS,
  Platform,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { Settings } from '../src/types';

const THEME_OPTIONS: { label: string; value: Settings['theme'] }[] = [
  { label: 'System', value: 'system' },
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
];

const FONT_SIZE_OPTIONS: { label: string; value: Settings['fontSize'] }[] = [
  { label: 'Small', value: 'small' },
  { label: 'Medium', value: 'medium' },
  { label: 'Large', value: 'large' },
];

const TRANSLATION_OPTIONS: { label: string; value: Settings['defaultTranslation'] }[] = [
  { label: 'KJV', value: 'kjv' },
  { label: 'WEB', value: 'web' },
  { label: 'ASV', value: 'asv' },
];

interface PickerState {
  visible: boolean;
  title: string;
  key: keyof Settings;
  options: { label: string; value: string }[];
}

export default function SettingsScreen() {
  const { state, colors, updateSetting, deleteAllNotes } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { settings } = state;

  const [picker, setPicker] = useState<PickerState>({
    visible: false,
    title: '',
    key: 'theme',
    options: [],
  });

  const handleDeleteAll = useCallback(() => {
    Alert.alert(
      'Delete All Notes',
      'This will permanently delete all your notes. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete All', style: 'destructive', onPress: deleteAllNotes },
      ]
    );
  }, [deleteAllNotes]);

  const showPicker = useCallback(
    (title: string, key: keyof Settings, options: { label: string; value: string }[]) => {
      if (Platform.OS === 'ios') {
        const labels = [...options.map((o) => o.label), 'Cancel'];
        ActionSheetIOS.showActionSheetWithOptions(
          { title, options: labels, cancelButtonIndex: labels.length - 1 },
          (index) => {
            if (index < options.length) {
              updateSetting(key, options[index].value);
            }
          }
        );
      } else {
        setPicker({ visible: true, title, key, options });
      }
    },
    [updateSetting]
  );

  const handlePickerSelect = useCallback(
    (value: string) => {
      updateSetting(picker.key, value);
      setPicker((p) => ({ ...p, visible: false }));
    },
    [picker.key, updateSetting]
  );

  const getLabel = (key: keyof Settings, options: { label: string; value: string }[]) => {
    return options.find((o) => o.value === settings[key])?.label ?? '';
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.secondaryBg }]}>
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: colors.background }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={[styles.backButton, { color: colors.accent }]}>← Back</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Settings</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>APPEARANCE</Text>
        <View style={[styles.section, { backgroundColor: colors.background }]}>
          <Pressable style={styles.row} onPress={() => showPicker('Theme', 'theme', THEME_OPTIONS)}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Theme</Text>
            <Text style={[styles.rowValue, { color: colors.textSecondary }]}>
              {getLabel('theme', THEME_OPTIONS)} ▼
            </Text>
          </Pressable>
          <View style={[styles.rowSeparator, { backgroundColor: colors.separator }]} />
          <Pressable style={styles.row} onPress={() => showPicker('Font Size', 'fontSize', FONT_SIZE_OPTIONS)}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Font Size</Text>
            <Text style={[styles.rowValue, { color: colors.textSecondary }]}>
              {getLabel('fontSize', FONT_SIZE_OPTIONS)} ▼
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>BIBLE</Text>
        <View style={[styles.section, { backgroundColor: colors.background }]}>
          <Pressable style={styles.row} onPress={() => showPicker('Default Translation', 'defaultTranslation', TRANSLATION_OPTIONS)}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Default Translation</Text>
            <Text style={[styles.rowValue, { color: colors.textSecondary }]}>
              {getLabel('defaultTranslation', TRANSLATION_OPTIONS)} ▼
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>DATA</Text>
        <View style={[styles.section, { backgroundColor: colors.background }]}>
          <Pressable style={styles.row} onPress={handleDeleteAll}>
            <Text style={[styles.rowLabel, { color: colors.danger }]}>Delete All Notes</Text>
            <Text style={[styles.rowValue, { color: colors.textSecondary }]}>→</Text>
          </Pressable>
        </View>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>ABOUT</Text>
        <View style={[styles.section, { backgroundColor: colors.background }]}>
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Scriptures</Text>
            <Text style={[styles.rowValue, { color: colors.textSecondary }]}>v1.0.0</Text>
          </View>
        </View>
      </ScrollView>

      {/* Android picker modal */}
      {Platform.OS === 'android' && (
        <Modal
          visible={picker.visible}
          transparent
          animationType="fade"
          onRequestClose={() => setPicker((p) => ({ ...p, visible: false }))}
        >
          <Pressable
            style={styles.pickerOverlay}
            onPress={() => setPicker((p) => ({ ...p, visible: false }))}
          >
            <View style={[styles.pickerDropdown, { backgroundColor: colors.secondaryBg }]}>
              <Text style={[styles.pickerTitle, { color: colors.textSecondary }]}>
                {picker.title}
              </Text>
              <View style={[styles.pickerDivider, { backgroundColor: colors.separator }]} />
              {picker.options.map((option, index) => (
                <React.Fragment key={option.value}>
                  <Pressable
                    style={styles.pickerItem}
                    onPress={() => handlePickerSelect(option.value)}
                  >
                    <Text
                      style={[
                        styles.pickerItemText,
                        { color: colors.text },
                        settings[picker.key] === option.value && {
                          color: colors.accent,
                          fontWeight: '600',
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                    {settings[picker.key] === option.value && (
                      <Text style={[styles.pickerCheck, { color: colors.accent }]}>✓</Text>
                    )}
                  </Pressable>
                  {index < picker.options.length - 1 && (
                    <View style={[styles.pickerDivider, { backgroundColor: colors.separator }]} />
                  )}
                </React.Fragment>
              ))}
              <View style={[styles.pickerDivider, { backgroundColor: colors.separator }]} />
              <Pressable
                style={styles.pickerItem}
                onPress={() => setPicker((p) => ({ ...p, visible: false }))}
              >
                <Text style={[styles.pickerItemText, { color: colors.textSecondary }]}>
                  Cancel
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backButton: {
    fontSize: 17,
    width: 60,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '500',
    paddingHorizontal: 32,
    paddingTop: 24,
    paddingBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  section: {
    marginHorizontal: 16,
    borderRadius: 10,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 44,
  },
  rowLabel: {
    fontSize: 17,
  },
  rowValue: {
    fontSize: 17,
  },
  rowSeparator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  pickerOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  pickerDropdown: {
    borderRadius: 12,
    minWidth: 260,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  pickerTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    textAlign: 'center',
  },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  pickerItemText: {
    fontSize: 16,
  },
  pickerCheck: {
    fontSize: 16,
    fontWeight: '600',
  },
  pickerDivider: {
    height: StyleSheet.hairlineWidth,
  },
});
