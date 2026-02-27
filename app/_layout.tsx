import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '@fastshot/auth';
import { Colors } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { GuestProvider } from '@/context/GuestContext';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <GuestProvider>
        <AuthProvider
          supabaseClient={supabase}
          routes={{
            login: '/(auth)/login',
            afterLogin: '/(tabs)/vault',
            // Allow guest access — tabs not auto-protected so guest mode works
            protected: [],
            guest: ['auth'],
          }}
        >
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: Colors.background },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen
              name="onboarding/index"
              options={{ headerShown: false, animation: 'fade' }}
            />
            <Stack.Screen name="(auth)" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="scanner/capture"
              options={{ headerShown: false, animation: 'slide_from_bottom' }}
            />
            <Stack.Screen name="scanner/confirm" options={{ headerShown: false }} />
            <Stack.Screen
              name="scanner/prescription-confirm"
              options={{ headerShown: false, animation: 'slide_from_bottom' }}
            />
            <Stack.Screen
              name="scanner/qr-result"
              options={{ headerShown: false, animation: 'slide_from_bottom' }}
            />
            <Stack.Screen name="medication/[id]" options={{ headerShown: false }} />
            <Stack.Screen
              name="medication/photo"
              options={{ headerShown: false, animation: 'fade' }}
            />
            <Stack.Screen name="locker/[id]" options={{ headerShown: false }} />
            <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
          </Stack>
        </AuthProvider>
      </GuestProvider>
    </SafeAreaProvider>
  );
}
