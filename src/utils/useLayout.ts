import { useWindowDimensions } from 'react-native';

/** Below this the app uses the phone layout, including narrow iPad windows. */
const SPLIT_MIN_WIDTH = 700;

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
    canPinSidebar: width >= 1000 && width > height,
    sidebarWidth: width >= 1200 ? 372 : 330,
    /** Room for two columns of settings. */
    twoColumns: width >= 1000,
  };
}
