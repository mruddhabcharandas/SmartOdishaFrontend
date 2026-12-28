import api from './api'

const FCM_TOKEN_STORAGE_KEY = 'so_fcm_token'

export const getAppTarget = () => {
  if (typeof window !== 'undefined' && window.__SMARTODISHA_APP_TARGET__) {
    return window.__SMARTODISHA_APP_TARGET__
  }
  return import.meta.env.VITE_APP_TARGET || 'web'
}

export const isNativeCapacitor = () => {
  try {
    return Boolean(typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.())
  } catch {
    return false
  }
}

export const getStoredFcmToken = () => {
  try {
    return localStorage.getItem(FCM_TOKEN_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export const setStoredFcmToken = (token) => {
  try {
    if (token) localStorage.setItem(FCM_TOKEN_STORAGE_KEY, String(token))
    else localStorage.removeItem(FCM_TOKEN_STORAGE_KEY)
  } catch {}
}

export const getActivePortalAuth = () => {
  try {
    const target = getAppTarget()
    const path = window.location?.pathname || ''
    const isSellerContext = target === 'seller' || path.startsWith('/business')
    const storeToken = localStorage.getItem('storeToken')
    const userToken = localStorage.getItem('token')

    if (isSellerContext && storeToken) {
      return { token: storeToken, appVariant: 'seller' }
    }
    if (userToken) {
      return { token: userToken, appVariant: target === 'seller' ? 'seller' : 'user' }
    }
    if (storeToken) {
      return { token: storeToken, appVariant: 'seller' }
    }
  } catch {}
  return { token: '', appVariant: 'user' }
}

export const registerDevicePushToken = async (fcmTokenInput) => {
  const fcmToken = String(fcmTokenInput || getStoredFcmToken() || '').trim()
  if (!fcmToken) return false

  const { token: authToken, appVariant } = getActivePortalAuth()
  if (!authToken) return false

  const platform =
    typeof window !== 'undefined' && window.Capacitor?.getPlatform
      ? window.Capacitor.getPlatform()
      : 'android'

  try {
    await api.post(
      '/api/push/register',
      {
        token: fcmToken,
        platform: ['android', 'ios', 'web'].includes(platform) ? platform : 'android',
        appVariant,
        deviceModel: typeof navigator !== 'undefined' ? String(navigator.userAgent || '').slice(0, 100) : '',
        appVersion: import.meta.env.VITE_APP_VERSION || '1.0.0'
      },
      { headers: { Authorization: `Bearer ${authToken}` } }
    )
    return true
  } catch (err) {
    console.warn('[MobileBridge] Failed to register FCM token:', err?.response?.data?.error || err?.message)
    return false
  }
}

export const unregisterDevicePushToken = async (explicitAuthToken) => {
  const fcmToken = getStoredFcmToken()
  const { token: fallbackToken } = getActivePortalAuth()
  const authToken = explicitAuthToken || fallbackToken
  if (!authToken) return

  try {
    await api.post(
      '/api/push/unregister',
      { token: fcmToken || undefined },
      { headers: { Authorization: `Bearer ${authToken}` } }
    )
  } catch {}
}

export async function createAndroidNotificationChannels() {
  const push = window.Capacitor?.Plugins?.PushNotifications
  if (!push?.createChannel) return

  const channels = [
    {
      id: 'orders_channel',
      name: 'Orders & Shipments',
      description: 'Live order confirmations, fulfillment alerts, and courier updates',
      importance: 5,
      visibility: 1,
      sound: 'default',
      vibration: true
    },
    {
      id: 'payments_channel',
      name: 'Payouts & Settlements',
      description: 'Seller payout disbursements, wallet settlements, and refund alerts',
      importance: 4,
      visibility: 1,
      sound: 'default',
      vibration: true
    },
    {
      id: 'catalog_channel',
      name: 'Listings & Inventory',
      description: 'Product approval status and low-stock inventory alerts',
      importance: 3,
      visibility: 1,
      sound: 'default'
    },
    {
      id: 'general_channel',
      name: 'General & Support',
      description: 'Support replies, account updates, and important announcements',
      importance: 3,
      visibility: 1,
      sound: 'default'
    }
  ]

  for (const ch of channels) {
    try {
      await push.createChannel(ch)
    } catch {}
  }
}

export async function initCapacitorPushNotifications({ onForegroundNotification, onNotificationTap } = {}) {
  if (!isNativeCapacitor()) return () => {}

  const plugins = window.Capacitor?.Plugins || {}
  const push = plugins.PushNotifications
  const statusBar = plugins.StatusBar
  const splash = plugins.SplashScreen

  try {
    if (statusBar?.setBackgroundColor) {
      await statusBar.setBackgroundColor({ color: getAppTarget() === 'seller' ? '#0f172a' : '#ffffff' })
    }
    if (statusBar?.setStyle) {
      await statusBar.setStyle({ style: getAppTarget() === 'seller' ? 'DARK' : 'LIGHT' })
    }
  } catch {}

  try {
    if (splash?.hide) {
      await splash.hide()
    }
  } catch {}

  if (!push) return () => {}

  const handles = []

  try {
    await createAndroidNotificationChannels()

    let permStatus = await push.checkPermissions()
    if (permStatus?.receive === 'prompt' || permStatus?.receive === 'prompt-with-rationale') {
      permStatus = await push.requestPermissions()
    }

    if (permStatus?.receive === 'granted') {
      const regHandle = await push.addListener('registration', async (tokenObj) => {
        if (tokenObj?.value) {
          setStoredFcmToken(tokenObj.value)
          await registerDevicePushToken(tokenObj.value)
        }
      })
      handles.push(regHandle)

      const errHandle = await push.addListener('registrationError', (err) => {
        console.warn('[FCM Registration Error]:', err)
      })
      handles.push(errHandle)

      const fgHandle = await push.addListener('pushNotificationReceived', (notification) => {
        try {
          window.dispatchEvent(new CustomEvent('so:notification-received', { detail: notification }))
        } catch {}
        if (onForegroundNotification) onForegroundNotification(notification)
      })
      handles.push(fgHandle)

      const tapHandle = await push.addListener('pushNotificationActionPerformed', (action) => {
        const data = action?.notification?.data || {}
        if (onNotificationTap && data?.route) {
          onNotificationTap(String(data.route), data)
        }
      })
      handles.push(tapHandle)

      await push.register()
    }
  } catch (err) {
    console.warn('[MobileBridge] Push init note:', err?.message || err)
  }

  return () => {
    handles.forEach((h) => {
      try { h?.remove?.() } catch {}
    })
  }
}
