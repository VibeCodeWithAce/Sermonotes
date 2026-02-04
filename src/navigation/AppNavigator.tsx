import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { NotesListScreen } from '../screens/NotesListScreen';
import { NoteEditorScreen } from '../screens/NoteEditorScreen';
import { SettingsScreen } from '../screens/SettingsScreen';

export type RootStackParamList = {
  NotesList: undefined;
  NoteEditor: { noteId: string | null };
  Settings: undefined;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}

const Stack = createNativeStackNavigator<RootStackParamList>();

function AppStack() {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      initialRouteName="NotesList"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="NotesList" component={NotesListScreen} />
      <Stack.Screen name="NoteEditor" component={NoteEditorScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <ThemeProvider>
        <AppStack />
      </ThemeProvider>
    </NavigationContainer>
  );
}
