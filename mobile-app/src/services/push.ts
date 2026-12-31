import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { notificationsApi } from '../api/notifications';
import { t } from '../i18n';

/**
 * Push messages come from Firebase Cloud Messaging. Android builds that contain
 * google-services.json give a Firebase token. On iOS the device gives an Apple
 * token, which the API cannot use yet, so iPhones rely on email and the list in
 * the app. See README.md.
 */
const isSupported = Platform.OS === 'android';

let registeredToken: string | null = null;

if (isSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/** Never throws: the app works without push messages. */
export async function registerPush(): Promise<void> {
  if (!isSupported) return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: t('Applications and jobs'),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) return;
    const { data } = await Notifications.getDevicePushTokenAsync();
    await notificationsApi.registerDevice(data, 'android');
    registeredToken = data;
  } catch (error) {
    if (__DEV__) console.warn('Push messages are not available in this build.', error);
  }
}

/** Stops messages to this phone before its user signs out. */
export async function unregisterPush(): Promise<void> {
  const token = registeredToken;
  registeredToken = null;
  if (token) await notificationsApi.removeDevice(token).catch(() => undefined);
}

export type PushData = Partial<Record<'type' | 'job_id' | 'application_id', string>>;

/** Calls back when the person taps a push message, also one that opened the app. */
export function onPushOpened(callback: (data: PushData) => void): () => void {
  if (!isSupported) return () => undefined;
  const open = (response: Notifications.NotificationResponse) =>
    callback((response.notification.request.content.data ?? {}) as PushData);
  const last = Notifications.getLastNotificationResponse();
  if (last) {
    Notifications.clearLastNotificationResponse();
    open(last);
  }
  const subscription = Notifications.addNotificationResponseReceivedListener(open);
  return () => subscription.remove();
}
