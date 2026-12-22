import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useEffect } from 'react';
import { openLaunchShot, seedScreenshotProfile } from '@/lib/screenshotMode';
import { initSubscriptions } from '@/lib/subscription';
import { useStoreHydrated } from '@/store/userStore';
import { useColors } from '@/theme';

export default function RootLayout() {
  const colors = useColors();
  const hydrated = useStoreHydrated();
  useEffect(() => {
    if (!hydrated) return;
    seedScreenshotProfile();
    openLaunchShot();
    void initSubscriptions();
  }, [hydrated]);

  return (
    <SafeAreaProvider>
      <KeyboardProvider>
      <StatusBar style={colors.dark ? 'light' : 'dark'} />
      {hydrated ? (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="profile" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="shop" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="university" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="paywall" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
          <Stack.Screen name="daily-quiz" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom', gestureEnabled: false }} />
        </Stack>
      ) : (
        <View style={{ flex: 1, backgroundColor: colors.bg }} />
      )}
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
