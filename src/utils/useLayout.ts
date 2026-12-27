import { useWindowDimensions } from 'react-native';

/**
 * Below this the app uses the phone layout: iPhones, a closed iPhone Duo and
 * narrow iPad windows. An open iPhone Duo is 951x669 points, 669 wide upright.
 */
const SPLIT_MIN_WIDTH = 640;

/**
 * Which layout fits the current window. Based on the window, not the device,
 * so it stays right through rotation and iPad multitasking.
 */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  const isWide = width >= SPLIT_MIN_WIDTH;
  return {
    width,
    height,
    /** Room for the notes list and the note together. */
    isWide,
    /** Room to keep the list beside the note instead of sliding it over. */
    canPinSidebar: width >= 900 && width > height,
    /** Too tight for both while the keyboard is up (iPhone Duo): the list steps aside. */
    hideListWhileTyping: width < 1000,
    sidebarWidth: width >= 1200 ? 372 : width >= 1000 ? 330 : 290,
    /** Room for two columns of settings. */
    twoColumns: width >= 900,
  };
}
