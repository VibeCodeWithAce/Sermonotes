import React from 'react';
import {
  Alert,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { useNotesContext } from '../context/NotesContext';
import { Translation } from '../types';

const TRANSLATIONS: { value: Translation; label: string; description: string }[] = [
  { value: 'KJV', label: 'KJV', description: 'King James Version' },
  { value: 'WEB', label: 'WEB', description: 'World English Bible' },
  { value: 'ASV', label: 'ASV', description: 'American Standard Version' },
];

const THEME_OPTIONS: { value: 'light' | 'dark' | 'system'; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
];

export function SettingsScreen() {
  const navigation = useNavigation();
  const { colors, theme, setTheme } = useTheme();
  const { notes, translation, setTranslation, deleteAllNotes, exportNotes } = useNotesContext();

  const handleTranslationChange = (value: Translation) => {
    setTranslation(value);
  };

  const handleExport = async () => {
    if (notes.length === 0) {
      Alert.alert('No Notes', 'There are no notes to export.');
      return;
    }

    try {
      const payload = await exportNotes();
      await Share.share({
        title: 'Sermonotes Export',
        message: payload,
      });
    } catch {
      Alert.alert('Export Failed', 'Unable to export notes right now.');
    }
  };

  const handleDeleteAll = () => {
    if (notes.length === 0) {
      Alert.alert('No Notes', 'There are no notes to delete.');
      return;
    }
    Alert.alert(
      'Delete All Notes',
      `Are you sure you want to delete all ${notes.length} notes? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete All',
          style: 'destructive',
          onPress: () => {
            deleteAllNotes();
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12}>
          <Text style={[styles.backArrow, { color: colors.accent }]}>←</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Bible Translation */}
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
          Bible Translation
        </Text>
        <View style={[styles.section, { borderColor: colors.border }]}>
          {TRANSLATIONS.map((item, index) => (
            <Pressable
              key={item.value}
              style={[
                styles.optionRow,
                index < TRANSLATIONS.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}
              onPress={() => handleTranslationChange(item.value)}
            >
              <View>
                <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>
                  {item.label}
                </Text>
                <Text style={[styles.optionDesc, { color: colors.textSecondary }]}>
                  {item.description}
                </Text>
              </View>
              <View
                style={[
                  styles.radio,
                  { borderColor: colors.accent },
                  translation === item.value && { backgroundColor: colors.accent },
                ]}
              />
            </Pressable>
          ))}
        </View>

        {/* Appearance */}
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
          Appearance
        </Text>
        <View style={[styles.section, { borderColor: colors.border }]}>
          {THEME_OPTIONS.map((item, index) => (
            <Pressable
              key={item.value}
              style={[
                styles.optionRow,
                index < THEME_OPTIONS.length - 1 && {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: colors.border,
                },
              ]}
              onPress={() => setTheme(item.value)}
            >
              <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>
                {item.label}
              </Text>
              <View
                style={[
                  styles.radio,
                  { borderColor: colors.accent },
                  theme === item.value && { backgroundColor: colors.accent },
                ]}
              />
            </Pressable>
          ))}
        </View>

        {/* Data */}
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
          Data
        </Text>
        <View style={[styles.section, { borderColor: colors.border }]}>
          <Pressable
            style={[
              styles.optionRow,
              { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
            ]}
            onPress={handleExport}
          >
            <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>
              Export All Notes
            </Text>
          </Pressable>
          <Pressable style={styles.optionRow} onPress={handleDeleteAll}>
            <Text style={[styles.optionLabel, { color: '#FF3B30' }]}>
              Delete All Notes
            </Text>
          </Pressable>
        </View>

        {/* About */}
        <View style={styles.about}>
          <Text style={[styles.aboutName, { color: colors.textPrimary }]}>
            Sermonotes
          </Text>
          <Text style={[styles.aboutVersion, { color: colors.textSecondary }]}>
            Version 1.0.0
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backArrow: {
    fontSize: 24,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 24,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 28,
    marginBottom: 8,
  },
  section: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  optionLabel: {
    fontSize: 16,
  },
  optionDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
  },
  about: {
    alignItems: 'center',
    marginTop: 48,
  },
  aboutName: {
    fontSize: 16,
    fontWeight: '500',
  },
  aboutVersion: {
    fontSize: 13,
    marginTop: 4,
  },
});
