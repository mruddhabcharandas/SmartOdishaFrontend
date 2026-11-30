import { createContext, useContext, useState, useEffect, useRef } from 'react'
import { useToast } from '../components/Toast'
import { useAuth } from './AuthContext'
import api from './api'

const WishlistContext = createContext()

const sanitizeWishlistItems = (items) => {
  if (!Array.isArray(items)) return []
  return items.filter((item) => {
    if (!item || typeof item !== 'object') return false
    if ('product' in item) {
      return Boolean(item.product && typeof item.product === 'object' && (item.product._id || item.product.id) && item.product.name && item.product.isActive !== false)
    }
    return Boolean((item._id || item.id) && item.name && item.isActive !== false)
  })
}

const readLocalWishlist = () => {
  if (typeof window === 'undefined') return []
  try {
    const saved = localStorage.getItem('wishlist')
    return sanitizeWishlistItems(saved ? JSON.parse(saved) : [])
  } catch {
    return []
  }
}

export function WishlistProvider({ children }) {
  const { notify } = useToast()
  const { token, user } = useAuth()
  const [wishlist, setWishlist] = useState(readLocalWishlist)
  const [mode, setMode] = useState((token && user?.role === 'customer') ? 'server' : 'guest')
  const mergedRef = useRef(false)

  useEffect(() => {
    if (mode === 'guest') {
      localStorage.setItem('wishlist', JSON.stringify(sanitizeWishlistItems(wishlist)))
    }
  }, [wishlist, mode])

  useEffect(() => {
    if (!token || user?.role !== 'customer') {
      setMode('guest')
      mergedRef.current = false
      if (!token) {
        setWishlist(readLocalWishlist())
      }
      return
    }

    setMode('server')

    const syncServerWishlist = async () => {
      try {
        const localItems = !mergedRef.current ? readLocalWishlist() : []

        if (localItems.length) {
          for (const item of localItems) {
            const pid = item._id || item.id
            if (!pid) continue
            try {
              await api.post('/api/wishlist/add', { productId: pid })
            } catch {}
          }
          localStorage.removeItem('wishlist')
          mergedRef.current = true
        }

        const { data } = await api.get('/api/wishlist')
        setWishlist(sanitizeWishlistItems(data?.items))
      } catch (e) {
        console.error('Failed to sync server wishlist', e)
      }
    }

    syncServerWishlist()
  }, [token, user])

  const addToWishlist = async (product) => {
    const pid = product?._id || product?.id
    if (!pid) return false

    if (mode === 'guest') {
      setWishlist(prev => {
        const clean = sanitizeWishlistItems(prev)
        const existing = clean.find(item => (item._id || item.id) === pid)
        if (existing) {
          return clean
        }
        return [...clean, { ...product, _id: pid }]
      })
      notify('Added to wishlist', 'success')
      return true
    }

    try {
      const { data } = await api.post('/api/wishlist/add', { productId: pid })
      setWishlist(sanitizeWishlistItems(data?.wishlist?.items))
      notify('Added to wishlist', 'success')
      return true
    } catch (err) {
      console.error('addToWishlist error:', err)
      notify(err?.response?.data?.error || 'Could not add to wishlist', 'error')
      return false
    }
  }

  const removeFromWishlist = async (productId) => {
    const pid = productId

    if (mode === 'guest') {
      setWishlist(prev => sanitizeWishlistItems(prev).filter(item => (item._id || item.id) !== pid))
      notify('Removed from wishlist', 'success')
      return
    }

    try {
      const { data } = await api.delete(`/api/wishlist/remove/${pid}`)
      setWishlist(sanitizeWishlistItems(data?.wishlist?.items))
      notify('Removed from wishlist', 'success')
    } catch (err) {
      console.error('removeFromWishlist error:', err)
      notify(err?.response?.data?.error || 'Could not remove from wishlist', 'error')
    }
  }

  const isInWishlist = (productId) => {
    const pid = productId
    return wishlist.some(item => (item.product?._id || item.product?.id || item._id || item.id) === pid)
  }

  const wishlistCount = wishlist.length

  return (
    <WishlistContext.Provider value={{ 
      wishlist, 
      setWishlist, 
      addToWishlist, 
      removeFromWishlist, 
      isInWishlist, 
      wishlistCount 
    }}>
      {children}
    </WishlistContext.Provider>
  )
}

export const useWishlist = () => useContext(WishlistContext)
