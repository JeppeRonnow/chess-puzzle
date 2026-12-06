import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { FONT_SOURCES } from '@/constants/fonts';
import { loadProgress } from '@/lib/progress';
import { PlaceholderAd } from '@/components/PlaceholderAd';

// Keep the splash screen up until fonts and saved progress are ready, so nothing flashes.
SplashScreen.preventAutoHideAsync().catch(() => {});

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts(FONT_SOURCES);
  const [progressLoaded, setProgressLoaded] = useState(false);
  useEffect(() => {
    loadProgress().finally(() => setProgressLoaded(true));
  }, []);
  // On a font error, carry on with system fonts.
  const ready = (fontsLoaded || !!fontError) && progressLoaded;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        </Stack>
        <StatusBar style="auto" />
        <PlaceholderAd />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
