import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'

/** Ask once for permission (safe on web/simulator). */
export async function ensurePushPermission(): Promise<boolean> {
    if (!Device.isDevice) return true
    const { status: existing } = await Notifications.getPermissionsAsync()
    if (existing === 'granted') return true
    const { status } = await Notifications.requestPermissionsAsync()
    return status === 'granted'
}

/** Schedule a local notification at an absolute time. */
export async function scheduleLocalReminder(title: string, body: string, when: Date) {
    // Ensure it's at least a moment in the future (iOS requirement)
    if (when.getTime() <= Date.now() + 1500) {
        when = new Date(Date.now() + 2000)
    }

    // Cross-SDK friendly trigger object; cast to the union Expo expects.
    const trigger = { type: 'date', date: when } as unknown as Notifications.NotificationTriggerInput

    return Notifications.scheduleNotificationAsync({
        content: {
            title,
            body,
            sound: 'default',
            priority: Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger,
    })
}

/** Cancel a scheduled local notification by id. */
export async function cancelLocalReminder(id: string) {
    try {
        await Notifications.cancelScheduledNotificationAsync(id)
    } catch {
        // ignore
    }
}

/** Foreground behavior (cast keeps TS happy across SDK variants). */
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        // Some SDKs (web) also expose this; harmless if ignored at runtime.
        // @ts-ignore
        shouldShowBanner: true,
    }),
} as unknown as Notifications.NotificationHandler)
