import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useToast } from './Toast'
import {
  getAppTarget,
  initCapacitorPushNotifications,
  isNativeCapacitor,
  registerDevicePushToken
} from '../lib/mobileBridge'

/**
 * Coordinates Capacitor native runtime:
 * - FCM Push registration & deep-link routing on tap
 * - Android hardware back button handling inside React Router
 */
export default function MobileAppBridge() {
  const navigate = useNavigate()
  const { notify } = useToast()
  const [lastExitPress, setLastExitPress] = useState(0)

  useEffect(() => {
    let cleanupPush = () => {}
    let backHandle = null

    const setup = async () => {
      cleanupPush = await initCapacitorPushNotifications({
        onForegroundNotification: (notification) => {
          const title = notification?.title || 'Notification'
          const body = notification?.body || ''
          notify(body ? `${title}: ${body}` : title, 'info')
        },
        onNotificationTap: (route) => {
          if (route && typeof route === 'string') {
            navigate(route)
          }
        }
      })

      if (isNativeCapacitor() && window.Capacitor?.Plugins?.App?.addListener) {
        try {
          backHandle = await window.Capacitor.Plugins.App.addListener('backButton', ({ canGoBack }) => {
            const path = window.location.pathname
            const isRoot =
              getAppTarget() === 'seller'
                ? path === '/business/dashboard' || path === '/business/login' || path === '/'
                : path === '/'

            if (!isRoot && (canGoBack || window.history.length > 1)) {
              window.history.back()
            } else {
              const now = Date.now()
              if (now - lastExitPress < 2000) {
                window.Capacitor?.Plugins?.App?.exitApp?.()
              } else {
                setLastExitPress(now)
                notify('Press back again to exit', 'info')
              }
            }
          })
        } catch {}
      }
    }

    setup()
    return () => {
      cleanupPush()
      try { backHandle?.remove?.() } catch {}
    }
  }, [])

  // Re-sync FCM token whenever auth changes or route moves across portals
  useEffect(() => {
    if (!isNativeCapacitor()) return
    registerDevicePushToken()
    const onStorage = () => registerDevicePushToken()
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', onStorage)
    }
  }, [])

  return null
}
