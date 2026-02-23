import { Redirect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Colors } from '@/constants/theme';

const ONBOARDING_KEY = '@mediscan_onboarded';

export default function Index() {
  const [loading, setLoading] = useState(true);
  const [onboarded, setOnboarded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_KEY).then((value) => {
      setOnboarded(value === 'true');
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.cadetBlue }}>
        <ActivityIndicator color={Colors.textOnDark} size="large" />
      </View>
    );
  }

  return <Redirect href={onboarded ? '/(tabs)/vault' : '/onboarding'} />;
}
