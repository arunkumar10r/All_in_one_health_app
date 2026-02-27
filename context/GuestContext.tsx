import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const GUEST_MODE_KEY = '@mediscan_guest_mode';

interface GuestContextType {
  isGuest: boolean;
  isGuestLoading: boolean;
  enterGuestMode: () => Promise<void>;
  exitGuestMode: () => Promise<void>;
}

const GuestContext = createContext<GuestContextType>({
  isGuest: false,
  isGuestLoading: true,
  enterGuestMode: async () => {},
  exitGuestMode: async () => {},
});

export function GuestProvider({ children }: { children: React.ReactNode }) {
  const [isGuest, setIsGuest] = useState(false);
  const [isGuestLoading, setIsGuestLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(GUEST_MODE_KEY)
      .then((value) => setIsGuest(value === 'true'))
      .catch(() => {})
      .finally(() => setIsGuestLoading(false));
  }, []);

  const enterGuestMode = useCallback(async () => {
    await AsyncStorage.setItem(GUEST_MODE_KEY, 'true');
    setIsGuest(true);
  }, []);

  const exitGuestMode = useCallback(async () => {
    await AsyncStorage.removeItem(GUEST_MODE_KEY);
    setIsGuest(false);
  }, []);

  return (
    <GuestContext.Provider value={{ isGuest, isGuestLoading, enterGuestMode, exitGuestMode }}>
      {children}
    </GuestContext.Provider>
  );
}

export const useGuestMode = () => useContext(GuestContext);
