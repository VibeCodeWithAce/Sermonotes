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
  Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { Settings, ThemeColors } from '../src/types';
import { Icon, IconName } from '../src/components/Icon';
import { haptic } from '../src/utils/haptics';
import { PRIVACY_URL, SUPPORT_URL, SUPPORT_EMAIL } from '../src/constants/links';

async function openLink(url: string, isEmail = false) {
  haptic.selection();
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      isEmail ? 'No email app found' : "Couldn't open the page",
      isEmail ? `Email us at ${SUPPORT_EMAIL}` : 'Check your internet connection and try again.'
    );
  }
}

function SettingsRow({
  icon,
  iconBg,
  label,
  value,
  colors,
  onPress,
  destructive,
  trailing = 'chevronUpDown',
}: {
  icon: IconName;
  iconBg: string;
  label: string;
  value?: string;
  colors: ThemeColors;
  onPress?: () => void;
  destructive?: boolean;
  trailing?: 'chevronUpDown' | 'chevronRight' | 'external' | 'none';
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? colors.separator + '55' : 'transparent' },
      ]}
    >
      <View style={[styles.iconTile, { backgroundColor: iconBg }]}>
        <Icon name={icon} size={17} color="#FFFFFF" weight="medium" />
      </View>
      <Text style={[styles.rowLabel, { color: destructive ? colors.danger : colors.text }]}>
        {label}
      </Text>
      <View style={styles.rowRight}>
        {value ? (
          <Text style={[styles.rowValue, { color: colors.textSecondary }]}>{value}</Text>
        ) : null}
        {trailing !== 'none' && (
          <Icon name={trailing} size={13} color={colors.textSecondary} weight="semibold" />
        )}
      </View>
    </Pressable>
  );
}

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
    haptic.warning();
    Alert.alert(
      'Delete all notes?',
      'Every note will be permanently deleted. This can\'t be undone.',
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
          { title, options: labels, cancelButtonIndex: labels.length - 1, tintColor: colors.accent },
          (index) => {
            if (index < options.length) {
              haptic.selection();
              updateSetting(key, options[index].value);
            }
          }
        );
      } else {
        setPicker({ visible: true, title, key, options });
      }
    },
    [updateSetting, colors.accent]
  );

  const handlePickerSelect = useCallback(
    (value: string) => {
      haptic.selection();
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
      <View style={[styles.header, { paddingTop: insets.top + 2, backgroundColor: colors.secondaryBg }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.45 : 1 }]}
        >
          <Icon name="back" size={22} color={colors.accent} weight="semibold" />
          <Text style={[styles.backLabel, { color: colors.accent }]}>Notes</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Settings</Text>
        <View style={{ width: 80 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Appearance</Text>
        <View style={[styles.section, { backgroundColor: colors.background }]}>
          <SettingsRow
            icon="theme"
            iconBg="#5E5CE6"
            label="Theme"
            value={getLabel('theme', THEME_OPTIONS)}
            colors={colors}
            onPress={() => showPicker('Theme', 'theme', THEME_OPTIONS)}
          />
          <View style={[styles.rowSeparator, { backgroundColor: colors.separator }]} />
          <SettingsRow
            icon="textSize"
            iconBg="#0A84FF"
            label="Text Size"
            value={getLabel('fontSize', FONT_SIZE_OPTIONS)}
            colors={colors}
            onPress={() => showPicker('Text Size', 'fontSize', FONT_SIZE_OPTIONS)}
          />
        </View>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Bible</Text>
        <View style={[styles.section, { backgroundColor: colors.background }]}>
          <SettingsRow
            icon="book"
            iconBg={colors.accent}
            label="Default Translation"
            value={getLabel('defaultTranslation', TRANSLATION_OPTIONS)}
            colors={colors}
            onPress={() => showPicker('Default Translation', 'defaultTranslation', TRANSLATION_OPTIONS)}
          />
        </View>
        <Text style={[styles.sectionFooter, { color: colors.textSecondary }]}>
          KJV works offline. WEB and ASV need an internet connection the first time each verse is opened.
        </Text>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Data</Text>
        <View style={[styles.section, { backgroundColor: colors.background }]}>
          <SettingsRow
            icon="trash"
            iconBg={colors.danger}
            label="Delete All Notes"
            colors={colors}
            onPress={handleDeleteAll}
            destructive
            trailing="none"
          />
        </View>

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>About</Text>
        <View style={[styles.section, { backgroundColor: colors.background }]}>
          <SettingsRow
            icon="book"
            iconBg={colors.accent}
            label="Show Welcome Screen"
            colors={colors}
            trailing="chevronRight"
            onPress={async () => {
              haptic.selection();
              await updateSetting('onboarded', '0');
              router.back();
            }}
          />
          <View style={[styles.rowSeparator, { backgroundColor: colors.separator }]} />
          <SettingsRow
            icon="help"
            iconBg="#30B0C7"
            label="Help & Support"
            colors={colors}
            trailing="external"
            onPress={() => openLink(SUPPORT_URL)}
          />
          <View style={[styles.rowSeparator, { backgroundColor: colors.separator }]} />
          <SettingsRow
            icon="mail"
            iconBg="#34C759"
            label="Contact Us"
            value={SUPPORT_EMAIL}
            colors={colors}
            trailing="none"
            onPress={() => openLink(`mailto:${SUPPORT_EMAIL}?subject=Scriptures%20app`, true)}
          />
          <View style={[styles.rowSeparator, { backgroundColor: colors.separator }]} />
          <SettingsRow
            icon="privacy"
            iconBg="#5856D6"
            label="Privacy Policy"
            colors={colors}
            trailing="external"
            onPress={() => openLink(PRIVACY_URL)}
          />
          <View style={[styles.rowSeparator, { backgroundColor: colors.separator }]} />
          <SettingsRow
            icon="info"
            iconBg="#8E8E93"
            label="Scriptures"
            value="Version 1.0.0"
            colors={colors}
            trailing="none"
          />
        </View>
        <Text style={[styles.tagline, { color: colors.textSecondary }]}>
          Where your notes meet the Word.
        </Text>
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
                      <Icon name="check" size={20} color={colors.accent} />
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
    paddingLeft: 8,
    paddingRight: 16,
    paddingBottom: 4,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    width: 80,
    gap: 2,
  },
  backLabel: {
    fontSize: 17,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  sectionHeader: {
    fontSize: 13,
    paddingHorizontal: 32,
    paddingTop: 24,
    paddingBottom: 7,
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  sectionFooter: {
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 32,
    paddingTop: 7,
  },
  section: {
    marginHorizontal: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 48,
    gap: 12,
  },
  iconTile: {
    width: 30,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    fontSize: 17,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowValue: {
    fontSize: 17,
  },
  rowSeparator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 56,
  },
  tagline: {
    fontSize: 13,
    textAlign: 'center',
    paddingTop: 28,
    fontStyle: 'italic',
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
  pickerDivider: {
    height: StyleSheet.hairlineWidth,
  },
});
