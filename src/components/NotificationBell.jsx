import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../lib/api'

export default function NotificationBell({ portal = 'user', dark = false }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(false)

  const getToken = () => {
    if (portal === 'seller') return localStorage.getItem('storeToken') || ''
    return localStorage.getItem('token') || ''
  }

  const fetchNotifications = async () => {
    const tok = getToken()
    if (!tok) return
    try {
      setLoading(true)
      const { data } = await api.get('/api/push/notifications', {
        headers: { Authorization: `Bearer ${tok}` },
        params: { limit: 25 }
      })
      setItems(Array.isArray(data?.items) ? data.items : [])
      setUnreadCount(Number(data?.unreadCount || 0))
    } catch {
      // silent fallback
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchNotifications()
    const onNew = () => fetchNotifications()
    window.addEventListener('so:notification-received', onNew)
    const timer = setInterval(fetchNotifications, 60000)
    return () => {
      window.removeEventListener('so:notification-received', onNew)
      clearInterval(timer)
    }
  }, [portal])

  const markAllRead = async () => {
    const tok = getToken()
    if (!tok || unreadCount === 0) return
    try {
      await api.patch(
        '/api/push/notifications/read',
        {},
        { headers: { Authorization: `Bearer ${tok}` } }
      )
      setUnreadCount(0)
      setItems(prev => prev.map(n => ({ ...n, isRead: true })))
    } catch {}
  }

  const handleItemClick = async (item) => {
    const tok = getToken()
    if (tok && !item.isRead && item._id) {
      api.patch(
        '/api/push/notifications/read',
        { notificationId: item._id },
        { headers: { Authorization: `Bearer ${tok}` } }
      ).catch(() => {})
      setItems(prev => prev.map(n => (n._id === item._id ? { ...n, isRead: true } : n)))
      setUnreadCount(c => Math.max(0, c - 1))
    }
    setOpen(false)
    if (item.route) navigate(item.route)
  }

  if (!getToken()) return null

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open
          setOpen(next)
          if (next) fetchNotifications()
        }}
        title="Notifications"
        className={`relative p-2 rounded-xl transition ${
          dark
            ? 'text-slate-300 hover:text-white hover:bg-slate-800'
            : 'text-slate-600 hover:text-indigo-700 hover:bg-indigo-50'
        }`}
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center shadow-xs">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 overflow-hidden text-slate-800">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-slate-800">Notifications</div>
                <div className="text-[11px] text-slate-500">
                  {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                </div>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {loading && items.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">Loading notifications…</div>
              ) : items.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">No notifications yet.</div>
              ) : (
                items.map(n => (
                  <button
                    key={n._id}
                    type="button"
                    onClick={() => handleItemClick(n)}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition flex items-start gap-2.5 ${
                      !n.isRead ? 'bg-indigo-50/40' : ''
                    }`}
                  >
                    <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${!n.isRead ? 'bg-indigo-600' : 'bg-slate-200'}`} />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{n.title}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 leading-relaxed">{n.body}</div>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {new Date(n.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
