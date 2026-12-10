import Ionicons from '@expo/vector-icons/Ionicons';
// Only the font weights the app uses, so the app stays small.
import { Gulzar_400Regular } from '@expo-google-fonts/gulzar/400Regular';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect, useRef } from 'react';
import { I18nManager, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setupNotificationHandler } from '../lib/notify';
import { AppProvider, useApp } from '../lib/store';

SplashScreen.preventAutoHideAsync().catch(() => {});
setupNotificationHandler();
// The app mirrors Urdu and Arabic itself, so the system must never mirror it a second time.
try {
  I18nManager.allowRTL(false);
  I18nManager.forceRTL(false);
} catch {
  // ignore
}

// The web preview has no notifications; the phone app always uses the real hook.
const useLastResponse: () => Notifications.NotificationResponse | null | undefined =
  Platform.OS === 'web' ? () => undefined : Notifications.useLastNotificationResponse;

/** Only these screens can be opened from a notification. */
function safeUrl(url: unknown): string | null {
  if (url === '/timetable' || url === '/review' || url === '/focus' || url === '/timer' || url === '/quiz' || url === '/backup') return url;
  if (typeof url === 'string' && /^\/exam\/[a-z0-9]{4,40}$/.test(url)) return url;
  return null;
}

function Root() {
  const { ready, colors, isDark, data } = useApp();
  const [fontsLoaded] = useFonts({ Gulzar_400Regular, Inter_400Regular, Inter_600SemiBold, Inter_700Bold, ...Ionicons.font });
  const show = ready && fontsLoaded;
  const lastResponse = useLastResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (show) SplashScreen.hideAsync().catch(() => {});
  }, [show]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);

  useEffect(() => {
    if (!show || !data.settings.onboarded || !lastResponse) return;
    const id = lastResponse.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const url = safeUrl(lastResponse.notification.request.content.data?.url);
    if (!url) return;
    setTimeout(() => {
      if (url.startsWith('/exam/')) {
        const examId = url.slice(6);
        if (data.exams.some((e) => e.id === examId)) router.push({ pathname: '/exam/[id]', params: { id: examId } });
      } else if (url === '/review') router.push('/review');
      else if (url === '/timer') router.push('/timer');
      else if (url === '/quiz') router.push('/quiz');
      else router.navigate(url as '/timetable' | '/focus' | '/backup');
    }, 50);
  }, [show, lastResponse, data.settings.onboarded, data.exams]);

  if (!show) return null;
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade_from_bottom' }} />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Root />
      </AppProvider>
    </SafeAreaProvider>
  );
}
