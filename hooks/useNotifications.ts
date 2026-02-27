import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Medication } from '@/types/medication';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function requestNotificationPermissions(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function scheduleExpiryNotifications(medication: Medication): Promise<void> {
  if (!medication.expiryDate) return;
  const expiry = new Date(medication.expiryDate);
  const now = new Date();

  const channel = 'mediscan-expiry';

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channel, {
      name: 'Medication Expiry Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  // Cancel existing notifications for this med
  await cancelExpiryNotifications(medication.id);

  const schedules = [
    { label: '1 month', offset: -30 },
    { label: '1 week', offset: -7 },
    { label: '1 day', offset: -1 },
  ];

  for (const { label, offset } of schedules) {
    const triggerDate = new Date(expiry);
    triggerDate.setDate(triggerDate.getDate() + offset);

    if (triggerDate > now) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${medication.id}_${label.replace(' ', '_')}`,
        content: {
          title: `⚠️ ${medication.name} Expiring Soon`,
          body: `Your ${medication.name} expires in ${label}. Check your Digital Vault.`,
          data: { medicationId: medication.id },
          sound: true,
          ...(Platform.OS === 'android' && { channelId: channel }),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
        },
      });
    }
  }
}

export async function cancelExpiryNotifications(medicationId: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const notif of scheduled) {
    if (notif.identifier.startsWith(medicationId)) {
      await Notifications.cancelScheduledNotificationAsync(notif.identifier);
    }
  }
}
