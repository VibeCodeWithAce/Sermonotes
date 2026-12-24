import React from 'react';
import { Platform, StyleProp, ViewStyle } from 'react-native';
import { SymbolView, SymbolWeight } from 'expo-symbols';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

/**
 * One icon vocabulary for the whole app.
 * iOS renders Apple's SF Symbols; Android renders the matching Material icon.
 */
const ICONS = {
  settings: { ios: 'gearshape', android: 'settings' },
  sidebar: { ios: 'sidebar.left', android: 'view-sidebar' },
  compose: { ios: 'square.and.pencil', android: 'edit-note' },
  search: { ios: 'magnifyingglass', android: 'search' },
  back: { ios: 'chevron.left', android: 'arrow-back' },
  undo: { ios: 'arrow.uturn.backward', android: 'undo' },
  more: { ios: 'ellipsis.circle', android: 'more-vert' },
  check: { ios: 'checkmark', android: 'check' },
  bold: { ios: 'bold', android: 'format-bold' },
  italic: { ios: 'italic', android: 'format-italic' },
  underline: { ios: 'underline', android: 'format-underlined' },
  bulletList: { ios: 'list.bullet', android: 'format-list-bulleted' },
  orderedList: { ios: 'list.number', android: 'format-list-numbered' },
  book: { ios: 'book.closed', android: 'menu-book' },
  theme: { ios: 'circle.lefthalf.filled', android: 'contrast' },
  textSize: { ios: 'textformat.size', android: 'format-size' },
  trash: { ios: 'trash', android: 'delete-outline' },
  info: { ios: 'info.circle', android: 'info-outline' },
  chevronRight: { ios: 'chevron.right', android: 'chevron-right' },
  chevronUpDown: { ios: 'chevron.up.chevron.down', android: 'unfold-more' },
  share: { ios: 'square.and.arrow.up', android: 'ios-share' },
  close: { ios: 'xmark', android: 'close' },
  closeCircle: { ios: 'xmark.circle.fill', android: 'cancel' },
  copy: { ios: 'doc.on.doc', android: 'content-copy' },
  pin: { ios: 'pin.fill', android: 'push-pin' },
  unpin: { ios: 'pin.slash.fill', android: 'push-pin' },
  insert: { ios: 'text.insert', android: 'add' },
  privacy: { ios: 'hand.raised', android: 'privacy-tip' },
  help: { ios: 'questionmark.circle', android: 'help-outline' },
  mail: { ios: 'envelope', android: 'mail-outline' },
  external: { ios: 'arrow.up.right', android: 'open-in-new' },
  sparkles: { ios: 'sparkles', android: 'auto-awesome' },
  churchMode: { ios: 'bell.slash', android: 'notifications-off' },
  person: { ios: 'person.2', android: 'people-outline' },
  moon: { ios: 'moon.fill', android: 'dark-mode' },
  plus: { ios: 'plus', android: 'add' },
  location: { ios: 'mappin.and.ellipse', android: 'place' },
  arrowRight: { ios: 'arrow.right', android: 'arrow-forward' },
} as const;

export type IconName = keyof typeof ICONS;

interface Props {
  name: IconName;
  size?: number;
  color: string;
  weight?: SymbolWeight;
  style?: StyleProp<ViewStyle>;
}

export function Icon({ name, size = 22, color, weight = 'regular', style }: Props) {
  const def = ICONS[name];
  const material = (
    <MaterialIcons name={def.android as any} size={size} color={color} style={style as any} />
  );

  if (Platform.OS !== 'ios') return material;

  return (
    <SymbolView
      name={def.ios as any}
      size={size}
      tintColor={color}
      weight={weight}
      resizeMode="scaleAspectFit"
      style={[{ width: size, height: size }, style]}
      fallback={material}
    />
  );
}
