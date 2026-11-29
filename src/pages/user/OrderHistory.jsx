import { useEffect, useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import api from '../../lib/api'
import { getImageUrl } from '../../lib/cloudinary'
import { useAuth } from '../../lib/AuthContext'
import { useToast } from '../../components/Toast'
import LoadingSpinner from '../../components/LoadingSpinner'

const REVIEWED_PIDS_KEY = 'c2k_reviewed_product_ids'

function loadReviewedProductIds() {
  try {
    const raw = sessionStorage.getItem(REVIEWED_PIDS_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(arr) ? arr.filter(Boolean) : [])
  } catch {
    return new Set()
  }
}

function persistReviewedProductIds(set) {
  try {
    sessionStorage.setItem(REVIEWED_PIDS_KEY, JSON.stringify([...set]))
  } catch {}
}

function orderLineProductId(item) {
  const x = item?.product
  if (typeof x === 'string' && /^[a-f\d]{24}$/i.test(x)) return x
  if (x && typeof x === 'object' && x._id) return String(x._id)
  return ''
}

const fmtIST = (d) => {
  if (!d) return ''
  const date = new Date(d)
  if (isNaN(date.getTime())) return ''
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  })
}

const fmtDate = (d) => {
  if (!d) return ''
  const date = new Date(d)
  if (isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', month: 'short', day: 'numeric', year: 'numeric'
  })
}

const safeNumber = (num) => {
  const n = Number(num)
  return isNaN(n) || !isFinite(n) ? 0 : n
}

const STATUS_STEPS = ['Placed', 'Processing', 'Packed', 'Shipped', 'Delivered']

function getStatusIndex(order) {
  const s = order.status;
  if (s === 'DELIVERED' || s === 'FULFILLED') return 4;
  if (s === 'SHIPPED' || order.shipping?.waybill) return 3;
  if (s === 'PACKED') return 2;
  if (s === 'CONFIRMED' || s === 'PROCESSING') return 1;
  return 0; // PENDING, NEW, PENDING_CASH_APPROVAL, PENDING_PAYMENT
}

function getStatusColor(status) {
  const s = status === 'PENDING_CASH_APPROVAL' ? 'NEW' : status
  if (s === 'FULFILLED' || s === 'DELIVERED') return { bg: 'rgba(5,150,105,0.08)', border: 'rgba(5,150,105,0.2)', color: '#059669' }
  if (s === 'CANCELLED') return { bg: 'rgba(220,38,38,0.08)', border: 'rgba(220,38,38,0.2)', color: '#dc2626' }
  if (s === 'PENDING_PAYMENT' || s === 'PENDING') return { bg: 'rgba(217,119,6,0.1)', border: 'rgba(217,119,6,0.28)', color: '#b45309' }
  return { bg: 'rgba(40,116,240,0.08)', border: 'rgba(40,116,240,0.2)', color: '#2874f0' }
}

function getNextReconciliationCountdown() {
  const now = new Date()
  const istOffsetMs = 5.5 * 60 * 60 * 1000
  const istNow = new Date(now.getTime() + istOffsetMs)
  const y = istNow.getUTCFullYear()
  const m = istNow.getUTCMonth()
  const d = istNow.getUTCDate()
  const h = istNow.getUTCHours()

  const nextIstMs =
    h < 12
      ? Date.UTC(y, m, d, 12, 0, 0, 0)
      : Date.UTC(y, m, d + 1, 0, 0, 0, 0)

  const msRemaining = Math.max(0, (nextIstMs - istOffsetMs) - now.getTime())
  const totalMinutes = Math.max(1, Math.ceil(msRemaining / 60000))
  const hoursCeil = Math.max(1, Math.ceil(msRemaining / (60 * 60 * 1000)))
  const hrs = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  const nextLabel = h < 12 ? '12:00 PM IST' : '12:00 AM IST'
  const exactText = hrs > 0 ? `${hrs} hr${hrs > 1 ? 's' : ''} ${mins} min` : `${mins} min`
  return { hoursCeil, exactText, nextLabel }
}

function getETA(createdAt) {
  const d = new Date(createdAt)
  d.setDate(d.getDate() + 4)
  return d
}

const FEEDBACK_TAG_OPTIONS = [
  "⚡ Super Fast Delivery",
  "📦 Safe & Eco Packaging",
  "✨ Authentic Quality",
  "💰 Value for Money",
  "🤝 Polite Delivery Person",
  "💯 Exactly as Described"
]

const RATING_EMOTIONS = {
  1: { text: "Very Poor", emoji: "😞", color: "#dc2626" },
  2: { text: "Poor", emoji: "🙁", color: "#ea580c" },
  3: { text: "Good", emoji: "😊", color: "#d97706" },
  4: { text: "Very Good", emoji: "😃", color: "#2563eb" },
  5: { text: "Excellent!", emoji: "🤩", color: "#059669" }
}

const SupportGirlAvatar = ({ size = 38 }) => (
  <div
    style={{
      width: size,
      height: size,
      borderRadius: '50%',
      background: 'linear-gradient(135deg, #fbcfe8, #f472b6, #db2777)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: '0 2px 5px rgba(0,0,0,0.15)',
      overflow: 'hidden',
      flexShrink: 0,
      border: '2px solid #ffffff'
    }}
  >
    <svg viewBox="0 0 64 64" fill="none" width="85%" height="85%">
      {/* Hair back */}
      <path d="M18 24C18 14 24 8 32 8C40 8 46 14 46 24C46 32 44 42 42 46C38 48 26 48 22 46C20 42 18 32 18 24Z" fill="#371b10" />
      {/* Neck */}
      <path d="M28 38H36V45H28V38Z" fill="#fed7aa" />
      {/* Face */}
      <ellipse cx="32" cy="27" rx="11" ry="12" fill="#ffedd5" />
      {/* Hair front / bangs */}
      <path d="M21 21C24 16 30 15 32 17C35 15 41 16 43 21C44 26 42 30 42 30C40 22 36 20 32 20C28 20 24 22 22 30C22 30 20 26 21 21Z" fill="#451a03" />
      {/* Eyes */}
      <circle cx="28" cy="26" r="1.5" fill="#1e293b" />
      <circle cx="36" cy="26" r="1.5" fill="#1e293b" />
      {/* Gentle smile */}
      <path d="M29 32C30.5 33.5 33.5 33.5 35 32" stroke="#e11d48" strokeWidth="1.5" strokeLinecap="round" />
      {/* Blushing cheeks */}
      <circle cx="26" cy="29" r="1.5" fill="#fda4af" opacity="0.8" />
      <circle cx="38" cy="29" r="1.5" fill="#fda4af" opacity="0.8" />
      {/* Customer support headset */}
      <path d="M21 27C20 22 24 14 32 14C40 14 44 22 43 27" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <rect x="18" y="24" width="4" height="7" rx="2" fill="#0284c7" />
      <rect x="42" y="24" width="4" height="7" rx="2" fill="#0284c7" />
      <path d="M20 28C20 34 24 37 28 37" stroke="#0284c7" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <circle cx="29" cy="37" r="2" fill="#0f172a" />
      {/* Shirt */}
      <path d="M18 56C18 47 24 44 32 44C40 44 46 47 46 56V60H18V56Z" fill="#0284c7" />
    </svg>
  </div>
)

export default function OrderHistory() {
  const [orders, setOrders]       = useState([])
  const [loading, setLoading]     = useState(true)
  const [expandedId, setExpandedId] = useState(null)
  const [reviewedProductIds, setReviewedProductIds] = useState(loadReviewedProductIds)
  const navigate = useNavigate()
  const location = useLocation()
  const { token } = useAuth()
  const { notify } = useToast()

  // Support Tickets States
  const [myTickets, setMyTickets] = useState([])
  const [showTicketsModal, setShowTicketsModal] = useState(false)
  const [ticketTab, setTicketTab] = useState('list') // 'list' | 'detail' | 'create'
  const [activeTicket, setActiveTicket] = useState(null)
  const [ticketReply, setTicketReply] = useState('')
  const [sendingReply, setSendingReply] = useState(false)
  const [submittingTicket, setSubmittingTicket] = useState(false)
  const [resolvingTicket, setResolvingTicket] = useState(false)
  const [ticketCategory, setTicketCategory] = useState('Order Issue')
  const [ticketSubject, setTicketSubject] = useState('')
  const [ticketDescription, setTicketDescription] = useState('')
  const [ticketOrderId, setTicketOrderId] = useState('')

  // Order Delivery Feedback Modal States
  const [showFeedbackModal, setShowFeedbackModal] = useState(false)
  const [feedbackOrder, setFeedbackOrder] = useState(null)
  const [feedbackRating, setFeedbackRating] = useState(5)
  const [feedbackHover, setFeedbackHover] = useState(0)
  const [feedbackTags, setFeedbackTags] = useState([])
  const [feedbackComment, setFeedbackComment] = useState('')
  const [itemRatings, setItemRatings] = useState({})
  const [submittingFeedback, setSubmittingFeedback] = useState(false)

  // Cancellation Modal States
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [cancellingId, setCancellingId] = useState(null)
  const [cancelReason, setCancelReason] = useState('')

  const markProductReviewed = (pid) => {
    setReviewedProductIds((prev) => {
      const next = new Set(prev)
      next.add(pid)
      persistReviewedProductIds(next)
      return next
    })
  }

  const fetchMyTickets = async () => {
    try {
      const { data } = await api.get('/api/support-tickets/my-tickets')
      setMyTickets(Array.isArray(data) ? data : [])
    } catch (e) {
      console.warn('Could not fetch support tickets:', e)
    }
  }

  useEffect(() => {
    if (!token) { navigate('/login', { state: { from: location.pathname + location.search } }); return }
    api.get('/api/orders/my')
      .then(({ data }) => {
        setOrders(data)
        if (Array.isArray(data)) {
          data.forEach(o => {
            if (o.feedbackRating && o.feedbackRating > 0 && Array.isArray(o.items)) {
              o.items.forEach(it => {
                const pid = orderLineProductId(it)
                if (pid) markProductReviewed(pid)
              })
            }
          })
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
    fetchMyTickets()
  }, [token, navigate])

  const handleOpenHelp = (order) => {
    const oId = order ? order._id : ''
    setTicketOrderId(oId)
    setTicketCategory('Order Issue')
    setTicketSubject(order ? `Help with Order #${order.orderNumber || order._id.slice(-6).toUpperCase()}` : '')
    setTicketDescription('')
    setTicketTab('create')
    setShowTicketsModal(true)
  }

  const handleOpenTicketsHub = () => {
    fetchMyTickets()
    setTicketTab('list')
    setShowTicketsModal(true)
  }

  const handleSelectTicket = (t) => {
    setActiveTicket(t)
    setTicketReply('')
    setTicketTab('detail')
  }

  const handleSendTicketReply = async (e) => {
    e.preventDefault()
    if (!ticketReply.trim() || !activeTicket) return
    setSendingReply(true)
    try {
      const { data } = await api.post(`/api/support-tickets/${activeTicket._id}/messages`, {
        message: ticketReply.trim()
      })
      setActiveTicket(data)
      setMyTickets(prev => prev.map(t => t._id === data._id ? data : t))
      setTicketReply('')
      notify('Reply sent to support team', 'success')
    } catch (err) {
      notify(err?.response?.data?.error || 'Failed to send reply', 'error')
    } finally {
      setSendingReply(false)
    }
  }

  const handleResolveTicket = async () => {
    if (!activeTicket) return
    setResolvingTicket(true)
    try {
      const { data } = await api.put(`/api/support-tickets/${activeTicket._id}/resolve`)
      setActiveTicket(data)
      setMyTickets(prev => prev.map(t => t._id === data._id ? data : t))
      notify('Ticket marked as resolved. Thank you!', 'success')
    } catch (err) {
      notify(err?.response?.data?.error || 'Failed to resolve ticket', 'error')
    } finally {
      setResolvingTicket(false)
    }
  }

  const handleCreateTicket = async (e) => {
    e.preventDefault()
    if (!ticketSubject.trim() || !ticketDescription.trim()) return
    setSubmittingTicket(true)
    try {
      const { data } = await api.post('/api/support-tickets', {
        subject: ticketSubject.trim(),
        description: ticketDescription.trim(),
        category: ticketCategory,
        orderId: ticketOrderId || undefined
      })
      notify('Support ticket raised successfully!', 'success')
      setMyTickets(prev => [data, ...prev])
      setActiveTicket(data)
      setTicketTab('detail')
      setTicketSubject('')
      setTicketDescription('')
    } catch (err) {
      notify(err?.response?.data?.error || 'Failed to create support ticket', 'error')
    } finally {
      setSubmittingTicket(false)
    }
  }

  const [uploadingMediaMsgId, setUploadingMediaMsgId] = useState(null)

  const handleUploadMediaForRequest = async (e, msgId) => {
    const file = e.target.files?.[0]
    if (!file || !activeTicket) return

    const isVideo = file.type.startsWith('video/')
    const isImage = file.type.startsWith('image/')
    if (!isVideo && !isImage) {
      notify('Please select a valid image or video file', 'error')
      return
    }

    if (file.size > 25 * 1024 * 1024) {
      notify('File size must be under 25MB', 'error')
      return
    }

    setUploadingMediaMsgId(msgId)
    try {
      const formData = new FormData()
      formData.append('file', file)

      notify('Uploading verification media...', 'info')
      const { data: uploadRes } = await api.post('/api/upload/media', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })

      if (!uploadRes?.url) {
        throw new Error('Upload did not return a valid URL')
      }

      const { data: updatedTicket } = await api.post(`/api/support-tickets/${activeTicket._id}/upload-media`, {
        messageId: msgId,
        fileUrl: uploadRes.url,
        mediaType: uploadRes.mediaType || (isVideo ? 'VIDEO' : 'IMAGE')
      })

      notify('Verification media submitted successfully!', 'success')
      setActiveTicket(updatedTicket)
      setMyTickets((prev) => prev.map((t) => (t._id === updatedTicket._id ? updatedTicket : t)))
    } catch (err) {
      notify(err?.response?.data?.error || err.message || 'Failed to upload media', 'error')
    } finally {
      setUploadingMediaMsgId(null)
    }
  }

  // Feedback Handlers
  const handleOpenFeedback = (order, defaultRating = 5) => {
    if (order.feedbackRating) {
      notify('Feedback has already been submitted for this order', 'info')
      return
    }
    setFeedbackOrder(order)
    setFeedbackRating(defaultRating)
    setFeedbackHover(0)
    setFeedbackTags([])
    setFeedbackComment('')
    setItemRatings({})
    setShowFeedbackModal(true)
  }

  const handleToggleTag = (tag) => {
    setFeedbackTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    )
  }

  const handleSubmitFeedback = async (e) => {
    e.preventDefault()
    if (!feedbackOrder) return
    setSubmittingFeedback(true)
    try {
      const { data } = await api.post(`/api/orders/${feedbackOrder._id}/feedback`, {
        rating: feedbackRating,
        comment: feedbackComment,
        tags: feedbackTags
      })

      // Also mark all items in this order as reviewed
      feedbackOrder.items?.forEach((it) => {
        const pid = orderLineProductId(it)
        if (pid) markProductReviewed(pid)
      })

      // Also submit ratings for any order items rated in the modal
      for (const [pid, r] of Object.entries(itemRatings)) {
        if (r > 0) {
          try {
            await api.post(`/api/products/${pid}/reviews`, { rating: r, comment: '' })
            markProductReviewed(pid)
          } catch (e) {}
        }
      }

      setOrders(prev => prev.map(o => o._id === feedbackOrder._id ? {
        ...o,
        feedbackRating: data.feedbackRating,
        feedbackComment: data.feedbackComment,
        feedbackTags: data.feedbackTags,
        feedbackAt: data.feedbackAt
      } : o))

      notify('Thank you for rating your delivery!', 'success')
      setShowFeedbackModal(false)
    } catch (err) {
      notify(err?.response?.data?.error || 'Failed to submit feedback', 'error')
    } finally {
      setSubmittingFeedback(false)
    }
  }

  const [syncingPaymentId, setSyncingPaymentId] = useState(null)

  const handleSyncPendingPayment = async (order) => {
    setSyncingPaymentId(order._id)
    try {
      const { data: res } = await api.post('/api/orders/sync-pending', {
        cashfreeOrderId: order.cashfreeOrderId,
        razorpayOrderId: order.razorpayOrderId,
        gateway: order.paymentGateway
      })
      if (res?.paid) {
        notify('Payment verified and order confirmed successfully!', 'success')
      } else {
        notify('Payment is still awaiting gateway confirmation. Auto-reconciliation will re-check at the next 12 AM/PM IST cycle.', 'info')
      }
      const { data } = await api.get('/api/orders/my')
      setOrders(data)
    } catch (err) {
      notify(err?.response?.data?.message || 'Unable to verify payment right now', 'error')
    } finally {
      setSyncingPaymentId(null)
    }
  }

  const handleOpenCancel = (id) => {
    setCancellingId(id)
    setCancelReason('')
    setShowCancelModal(true)
  }

  const handleConfirmCancel = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const { data: res } = await api.post(`/api/orders/${cancellingId}/cancel-customer`, { reason: cancelReason })
      notify(
        res?.message || 'Cancellation request submitted for Admin approval. Refund (95%) will be generated once approved.',
        'success'
      )
      const { data } = await api.get('/api/orders/my')
      setOrders(data)
      setShowCancelModal(false)
    } catch (err) {
      notify(err?.response?.data?.message || err?.response?.data?.error || 'Failed to submit cancellation request', 'error')
    } finally {
      setLoading(false)
    }
  }

  /* ── LOADING ── */
  if (loading) return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700&display=swap');
        .oh-load-root { font-family:'DM Sans',sans-serif; background:#f8fafc; min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:32px; position:relative; overflow:hidden; color:#6b7280; }
        .oh-load-root::before { content:''; position:absolute; inset:0; background-image:radial-gradient(circle at 2px 2px, rgba(30,58,138,.05) 1px, transparent 0); background-size:32px 32px; }
      `}</style>
      <div className="oh-load-root">
        <LoadingSpinner text="Retrieving your orders..." />
      </div>
    </>
  )

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&display=swap');

        .oh-root{
          font-family:'DM Sans',system-ui,sans-serif;
          background: #f8fafc;
          min-height:100vh; color:#1e293b;
          position:relative; overflow-x:hidden;
          padding-bottom:32px;
        }
        .oh-wrap{
          max-width:1100px; margin:0 auto;
          padding:24px 16px 80px; position:relative; z-index:1;
        }
        @media(min-width:600px){.oh-wrap{padding:32px 24px 80px;}}

        /* ── page header ── */
        .oh-hd{
          display:flex; align-items:flex-start; justify-content:space-between;
          flex-wrap:wrap; gap:14px; margin-bottom:24px;
        }
        .oh-eyebrow{
          display:inline-flex; align-items:center; gap:7px;
          padding:4px 12px; border-radius:100px;
          background:rgba(30,58,138,0.08); border:1px solid rgba(30,58,138,0.15);
          color:#7c3aed; font-size:10px; font-weight:700; letter-spacing:.12em; text-transform:uppercase;
          margin-bottom:8px;
        }
        .oh-h1{
          font-size:28px;
          font-weight:900;
          color:#1e1b2e; line-height:1.2; margin-bottom:4px;
        }
        .oh-h1 span{
          background: linear-gradient(135deg, #4f46e5 0%, #4338ca 50%, #7c3aed 100%);
          background-clip: text;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        .oh-sub{font-size:14px;color:#6b7280;font-weight:500;}
        .oh-count-pill{
          display:inline-flex; align-items:center; gap:7px;
          padding:8px 16px; border-radius:100px;
          background:rgba(249,115,22,0.1); border:1px solid rgba(249,115,22,0.15);
          color:#4f46e5; font-size:12px; font-weight:700; white-space:nowrap;
          box-shadow:0 4px 20px rgba(249,115,22,0.1);
        }

        /* ── empty state ── */
        .oh-empty{
          background:white; border:1px solid #e2e8f0;
          border-radius:12px; padding:56px 24px; text-align:center;
          box-shadow:0 4px 20px rgba(0,0,0,0.05);
        }
        .oh-empty-ico{
          width:64px; height:64px; border-radius:50%; margin:0 auto 16px;
          background:#eff6ff; border:1px solid rgba(59,130,246,0.15);
          display:flex; align-items:center; justify-content:center; font-size:28px;
        }
        .oh-empty-h{
          font-size:20px; font-weight:700;
          color:#0f172a; margin-bottom:8px;
        }
        .oh-empty-p{font-size:14px;color:#64748b;margin-bottom:24px;}
        .oh-shop-btn{
          display:inline-flex; align-items:center; gap:8px;
          background: linear-gradient(135deg, #4f46e5, #4338ca); color:white;
          padding:12px 24px; border-radius:8px; border:none;
          font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.08em;
          cursor:pointer; font-family:'DM Sans',sans-serif; transition:all 0.15s;
          box-shadow:0 4px 20px rgba(249,115,22,0.2);
        }
        .oh-shop-btn:hover{background: linear-gradient(135deg, #4338ca, #dc2626); transform: translateY(-1px);}

        /* ── order list ── */
        .oh-list{display:flex;flex-direction:column;gap:16px;}

        /* ── order card ── */
        .oh-card{
          background:white; border:1px solid #e2e8f0;
          border-radius:12px; overflow:hidden;
          box-shadow:0 4px 16px rgba(15,23,42,0.05);
          transition:all .2s;
        }
        .oh-card:hover{box-shadow:0 4px 12px rgba(0,0,0,0.1);}
        .oh-card.expanded{box-shadow:0 4px 12px rgba(15,23,42,0.1); border-color:#3b82f6;}

        /* card header row */
        .oh-card-hd{
          padding:16px 20px; cursor:pointer;
          border-bottom:1px solid #f0f0f0;
          background:#fff;
          display:flex; align-items:center; justify-content:space-between;
          flex-wrap:wrap; gap:12px;
          transition:background .2s;
        }
        .oh-card-hd:hover{background:#fafafa;}
        @media(max-width:480px){.oh-card-hd{padding:12px 14px;}}

        .oh-card-meta{display:flex;flex-wrap:wrap;gap:24px;align-items:center;flex:1;}
        @media(max-width:480px){.oh-card-meta{gap:14px;}}

        .oh-meta-item{}
        .oh-meta-label{
          font-size:10px; font-weight:600;
          text-transform:uppercase; color:#878787; margin-bottom:4px;
        }
        .oh-meta-val{font-size:14px;font-weight:700;color:#212121;}
        @media(max-width:480px){.oh-meta-val{font-size:13px;}}

        /* status pill */
        .oh-status{
          display:inline-flex; align-items:center; gap:6px;
          padding:4px 12px; border-radius:100px;
          font-size:11px; font-weight:700; text-transform:uppercase;
        }
        .oh-sdot{width:6px;height:6px;border-radius:50%;}

        /* chevron */
        .oh-chevron{
          color:#878787; transition:transform .25s; flex-shrink:0;
        }
        .oh-chevron.open{transform:rotate(180deg);}

        /* order id */
        .oh-oid{
          font-size:12px; color:#3b82f6; font-weight:700;
          font-family:inherit;
        }

        /* ── expanded body ── */
        .oh-body{padding:24px 20px;display:flex;flex-direction:column;gap:24px;background:#fcfcff;border-top:1px solid #f0f0f0;}
        @media(max-width:480px){.oh-body{padding:16px;gap:20px;}}

        /* ── progress stepper ── */
        .oh-stepper-label{
          font-size:11px; font-weight:700;
          text-transform:uppercase; color:#878787; margin-bottom:12px;
          letter-spacing:0.04em;
        }
        .oh-stepper{
          display:flex; align-items:flex-start;
          position:relative;
        }
        .oh-step{
          flex:1; display:flex; flex-direction:column; align-items:center;
          position:relative; z-index:1;
        }
        /* connecting line */
        .oh-step:not(:last-child)::after{
          content:''; position:absolute;
          top:12px; left:50%; width:100%; height:2px;
          background:#e0e0e0;
          z-index:0;
        }
        .oh-step.done:not(:last-child)::after{
          background:#3b82f6;
        }
        .oh-step.cancelled-step:not(:last-child)::after{
          background:#f87171 !important;
        }

        .oh-step-circle{
          width:24px; height:24px; border-radius:50%;
          display:flex; align-items:center; justify-content:center;
          font-size:10px; font-weight:700; position:relative; z-index:1;
          transition:all .3s;
        }
        .oh-step-circle.done{background:#3b82f6;color:white;}
        .oh-step-circle.done.last{background:#059669;}
        .oh-step-circle.idle{background:#eff6ff;color:#3b82f6;border:2px solid #3b82f6;}

        .oh-step-label{
          margin-top:8px; font-size:11px; font-weight:700;
          text-transform:uppercase; text-align:center;
          transition:color .3s;
        }
        .oh-step-label.done{color:#3b82f6;}
        .oh-step-label.done.last{color:#059669;}
        .oh-step-label.idle{color:#878787;}

        /* eta */
        .oh-eta{
          display:inline-flex; align-items:center; gap:6px;
          font-size:12px; font-weight:600; color:#212121;
          background:#eff6ff; border:1px solid rgba(59,130,246,0.1);
          padding:6px 12px; border-radius:2px; margin-top:12px;
        }
        .oh-eta b{color:#3b82f6;}

        /* ── info grid ── */
        .oh-info-grid {
          display:grid; grid-template-columns:1fr;
          gap:14px;
        }
        @media(min-width:600px){.oh-info-grid{grid-template-columns:1fr 1fr;}}

        .oh-info-card{
          background:#fff; border:1px solid #e0e0e0;
          border-radius:2px; padding:16px;
          box-shadow:0 1px 2px rgba(0,0,0,0.04);
        }
        .oh-info-title{
          font-size:10px; font-weight:700;
          text-transform:uppercase; color:#878787; margin-bottom:8px;
          letter-spacing:0.04em;
        }
        .oh-info-row{font-size:13px;color:#212121;line-height:1.5;}
        .oh-info-row b{color:#212121;font-weight:700;}
        .oh-mono{font-family:monospace;font-size:11px;color:#3b82f6;}

        /* ── items ── */
        .oh-items-label{
          font-size:11px; font-weight:700;
          text-transform:uppercase; color:#878787; margin-bottom:10px;
        }
        .oh-items-list{display:flex;flex-direction:column;gap:12px;}

        .oh-item{
          display:flex; align-items:center; gap:16px;
          background:#fff; border:1px solid #e0e0e0;
          border-radius:2px; padding:16px;
        }
        .oh-item-img{
          width:60px; height:60px; border-radius:2px;
          background:white; border:1px solid #e0e0e0;
          overflow:hidden; flex-shrink:0;
          display:flex; align-items:center; justify-content:center;
        }
        .oh-item-img img{width:100%;height:100%;object-fit:contain;padding:4px;}
        .oh-item-placeholder{width:28px;height:28px;background:#f0f0f0;border-radius:2px;}
        .oh-item-name{font-size:14px;font-weight:700;color:#212121;line-height:1.4;margin-bottom:4px;}
        .oh-item-meta{font-size:12px;color:#878787;font-weight:500;}
        .oh-item-price{
          font-size:16px; font-weight:700;
          color:#212121; flex-shrink:0; margin-left:auto;
        }
        .oh-item-row{display:flex;align-items:center;gap:14px;width:100%;cursor:pointer;}
        .oh-rate-row{
          margin-top:12px;padding-top:12px;
          border-top:1px solid #f0f0f0;
          display:flex;flex-wrap:wrap;align-items:center;gap:12px;
        }
        .oh-rate-lbl{font-size:11px;font-weight:700;text-transform:uppercase;color:#878787;}
        .oh-rate-stars{display:flex;gap:6px;}
        .oh-rate-star{
          width:30px;height:30px;border-radius:2px;
          background:white;border:1px solid #e0e0e0;
          display:flex;align-items:center;justify-content:center;
          cursor:pointer;transition:all .15s;padding:0;
        }
        .oh-rate-star:hover{background:#eff6ff;border-color:#3b82f6;}
        .oh-rate-star svg{width:14px;height:14px;color:#f59e0b;}
        .oh-rate-done{font-size:12px;font-weight:700;color:#059669;}

        /* ── action sections ── */
        .oh-section-label{
          font-size:11px; font-weight:700;
          text-transform:uppercase; color:#878787; margin-bottom:10px;
          letter-spacing:0.04em;
        }
        .oh-action-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;}

        /* tracking pill */
        .oh-track-pill{
          display:inline-flex; align-items:center; gap:8px;
          background:#eff6ff; border:1px solid rgba(59,130,246,0.15);
          color:#3b82f6; padding:6px 12px; border-radius:2px;
          font-size:11px; font-weight:700; text-transform:uppercase;
        }

        /* action buttons */
        .oh-btn{
          display:inline-flex; align-items:center; gap:7px;
          padding:10px 20px; border-radius:2px; border:none;
          font-size:11px; font-weight:700; text-transform:uppercase;
          cursor:pointer; font-family:'DM Sans',sans-serif; transition:all 0.15s;
        }
        .oh-btn.violet{background:#4f46e5;color:white;}
        .oh-btn.violet:hover{background:#4338ca;}
        .oh-btn.green{background:#059669;color:white;}
        .oh-btn.green:hover{background:#047857;}
        .oh-btn.blue{background:#3b82f6;color:white;}
        .oh-btn.blue:hover{background:#2563eb;}
        .oh-btn.outline{background:white;color:#3b82f6;border:1px solid #3b82f6;}
        .oh-btn.outline:hover{background:#eff6ff;}

        /* ── star rating ── */
        .oh-stars{display:flex;gap:6px;flex-wrap:wrap;}
        .oh-star{
          width:36px; height:36px; border-radius:2px;
          background:white; border:1px solid #e0e0e0;
          display:flex; align-items:center; justify-content:center;
          cursor:pointer; transition:all .15s;
        }
        .oh-star:hover{background:#eff6ff;border-color:#3b82f6;transform:scale(1.05);}
        .oh-star svg{width:16px;height:16px;}
        .oh-star.low svg{color:#d1d5db;}
        .oh-star.high svg{color:#f59e0b;}

        /* divider */
        .oh-divider{
          height:1px; width:100%;
          background:#e0e0e0;
        }

        /* Premium summary grid */
        .oh-summary-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 16px;
          background: #fafafa;
          border: 1px solid #e0e0e0;
          border-radius: 2px;
          padding: 18px;
          margin-top: 10px;
        }
        @media(min-width: 600px) {
          .oh-summary-grid {
            grid-template-columns: 1fr 1fr;
          }
        }

        /* Help Modal overlays */
        .oh-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.5);
          backdrop-filter: blur(2px);
          z-index: 50;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }
        .oh-modal {
          background: white;
          border-radius: 4px;
          max-width: 500px;
          width: 100%;
          max-height: 90vh;
          overflow: auto;
          box-shadow: 0 4px 16px rgba(0,0,0,0.15);
          animation: ohUp 0.2s ease-out;
        }
        .oh-modal-header {
          padding: 16px 20px;
          border-bottom: 1px solid #f0f0f0;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .oh-modal-title {
          font-size: 16px;
          font-weight: 700;
          color: #212121;
        }
        .oh-modal-close {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          border: none;
          background: #f5f5f5;
          cursor: pointer;
          font-size: 18px;
          color: #212121;
        }
        .oh-modal-close:hover { background: #e0e0e0; }
        .oh-modal-body { padding: 20px; }
        .oh-form-group { margin-bottom: 16px; }
        .oh-form-label {
          display: block;
          font-size: 11px;
          font-weight: 700;
          color: #878787;
          text-transform: uppercase;
          letter-spacing: .04em;
          margin-bottom: 6px;
        }
        .oh-form-input {
          width: 100%;
          padding: 10px 12px;
          border: 1px solid #e0e0e0;
          border-radius: 2px;
          font-size: 14px;
          font-family: inherit;
          background: white;
          outline: none;
        }
        .oh-form-input:focus {
          border-color: #2874f0;
        }
        .oh-modal-footer {
          padding: 12px 20px;
          border-top: 1px solid #f0f0f0;
          display: flex;
          justify-content: flex-end;
          gap: 12px;
        }
        .oh-modal-btn {
          padding: 10px 20px;
          border-radius: 2px;
          border: none;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s;
          text-transform: uppercase;
        }
        .oh-modal-btn.cancel { background: #f5f5f5; color: #212121; }
        .oh-modal-btn.save { background: #fb641b; color: white; }
        .oh-modal-btn.save:hover { background: #e85a17; }

        /* Support Tickets & Feedback Additions */
        .oh-ticket-btn {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 8px 16px; border-radius: 100px;
          background: rgba(79, 70, 229, 0.08); border: 1px solid rgba(79, 70, 229, 0.2);
          color: #4f46e5; font-size: 12px; font-weight: 700; white-space: nowrap;
          cursor: pointer; transition: all 0.2s; font-family: inherit;
        }
        .oh-ticket-btn:hover {
          background: #4f46e5; color: white; border-color: #4f46e5;
          box-shadow: 0 4px 14px rgba(79, 70, 229, 0.25);
        }
        .oh-ticket-badge {
          background: #ef4444; color: white;
          font-size: 10px; font-weight: 800; border-radius: 999px;
          padding: 2px 7px; line-height: 1;
        }

        .oh-tag-chip {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 6px 12px; border-radius: 999px;
          font-size: 12px; font-weight: 600;
          cursor: pointer; transition: all 0.15s;
          border: 1px solid #e2e8f0; background: white; color: #475569;
          user-select: none;
        }
        .oh-tag-chip.active {
          background: #eff6ff; border-color: #3b82f6; color: #1d4ed8; font-weight: 700;
        }
        .oh-tag-chip:hover {
          border-color: #93c5fd;
        }

        .oh-tab-item {
          padding: 10px 16px; font-size: 13px; font-weight: 700;
          cursor: pointer; border-bottom: 2px solid transparent;
          color: #64748b; transition: all 0.15s;
        }
        .oh-tab-item.active {
          color: #4f46e5; border-bottom-color: #4f46e5;
        }

        @keyframes ohUp{
          from{opacity:0;transform:translateY(12px);}
          to  {opacity:1;transform:translateY(0);}
        }
      `}</style>

      <div className="oh-root">
        <div className="oh-wrap">

          {/* ── PAGE HEADER ── */}
          <div className="oh-hd">
            <div>
              <div className="oh-eyebrow">My Account</div>
              <h1 className="oh-h1">Order <span>History</span></h1>
              <p className="oh-sub font-medium">Track, manage and request support for your orders.</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="oh-ticket-btn"
                onClick={handleOpenTicketsHub}
              >
                <span style={{ fontSize: 15 }}>🎧</span>
                <span>Support Tickets</span>
                {myTickets.length > 0 && (
                  <span className="oh-ticket-badge">{myTickets.length}</span>
                )}
              </button>
              {orders.length > 0 && (
                <div className="oh-count-pill">
                  <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M20 7H4a2 2 0 00-2 2v10a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z M16 3H8a2 2 0 00-2 2v2h12V5a2 2 0 00-2-2z"/>
                  </svg>
                  {orders.length} Order{orders.length !== 1 ? 's' : ''}
                </div>
              )}
            </div>
          </div>

          {/* ── EMPTY ── */}
          {orders.length === 0 && (
            <div className="oh-empty">
              <div className="oh-empty-ico">📦</div>
              <div className="oh-empty-h">No Orders Yet</div>
              <p className="oh-empty-p">You haven't placed any orders. Browse our catalogue to get started.</p>
              <button className="oh-shop-btn" onClick={() => navigate('/products')}>
                Browse Catalogue
                <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3"/>
                </svg>
              </button>
            </div>
          )}

          {/* ── ORDER LIST ── */}
          {orders.length > 0 && (
            <div className="oh-list">
              {orders.map((order, idx) => {
                const isExpanded  = expandedId === order._id
                const statusIdx   = getStatusIndex(order)
                const isPaymentPending =
                  order.status === 'PENDING_PAYMENT' ||
                  order.status === 'PENDING' ||
                  (order.paymentStatus === 'PENDING' &&
                    ['CASHFREE', 'RAZORPAY', 'COD'].includes(order.paymentMethod) &&
                    Boolean(order.cashfreeOrderId || order.razorpayOrderId))
                const cancelReqStatus = order.cancelRequest?.status || 'NONE'
                const hasPendingCancel = cancelReqStatus === 'PENDING'
                const displayStatus = isPaymentPending
                  ? 'PAYMENT PENDING'
                  : order.status === 'PENDING_CASH_APPROVAL'
                  ? 'NEW'
                  : order.status
                const sc          = getStatusColor(isPaymentPending ? 'PENDING_PAYMENT' : order.status)
                const eta         = getETA(order.createdAt)
                const reconCountdown = isPaymentPending ? getNextReconciliationCountdown() : null

                const canCancel =
                  !isPaymentPending &&
                  !hasPendingCancel &&
                  !['CANCELLED', 'RETURNED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FULFILLED'].includes(order.status) &&
                  !order.shipping?.waybill &&
                  !order.delhiveryOrderId &&
                  !order.shiprocketOrderId;

                return (
                  <div
                    key={order._id}
                    className={`oh-card${isExpanded ? ' expanded' : ''}`}
                    style={{ animationDelay: `${idx * 40}ms` }}
                  >
                    {/* ── CARD HEADER ── */}
                    <div className="oh-card-hd" onClick={() => setExpandedId(isExpanded ? null : order._id)}>
                      <div className="oh-card-meta">

                        <div className="oh-meta-item">
                          <div className="oh-meta-label">Order Date</div>
                          <div className="oh-meta-val">{fmtDate(order.createdAt)}</div>
                        </div>

                        <div className="oh-meta-item">
                          <div className="oh-meta-label">Total</div>
                          <div className="oh-meta-val" style={{ color:'#2874f0' }}>
                            ₹{Math.round(safeNumber(order.totalEstimate)).toLocaleString()}
                          </div>
                        </div>

                        <div className="oh-meta-item">
                          <div className="oh-meta-label">Items</div>
                          <div className="oh-meta-val">{order.items.length}</div>
                        </div>

                        <div className="oh-meta-item">
                          <div className="oh-meta-label">Status</div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <div className="oh-status" style={{ background: sc.bg, border: `1px solid ${sc.border}`, color: sc.color }}>
                              <span className="oh-sdot" style={{ background: sc.color }} />
                              {displayStatus}
                            </div>
                            {hasPendingCancel && order.status !== 'CANCELLED' && (
                              <div className="oh-status" style={{ background: '#fef3c7', border: '1px solid #fcd34d', color: '#92400e', fontSize: 10 }}>
                                ⏳ CANCEL APPROVAL PENDING
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      <div style={{ display:'flex', alignItems:'center', gap:10, flexShrink:0 }}>
                        <span className="oh-oid">#{order.orderNumber || order._id.slice(-6).toUpperCase()}</span>
                        <svg className={`oh-chevron${isExpanded ? ' open' : ''}`} width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7"/>
                        </svg>
                      </div>
                    </div>

                    {/* ── PENDING PAYMENT SUMMARY STRIP (always visible if pending) ── */}
                    {isPaymentPending && reconCountdown && (
                      <div
                        style={{
                          background: '#fffbeb',
                          borderTop: '1px solid #fde68a',
                          padding: '10px 18px',
                          fontSize: 12.5,
                          color: '#92400e',
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10
                        }}
                      >
                        <div style={{ lineHeight: 1.45 }}>
                          <strong>⏳ Payment Verification Pending:</strong> If you have already paid, please wait — it will be automatically verified and confirmed within <strong>{reconCountdown.exactText}</strong> (next check at <strong>{reconCountdown.nextLabel}</strong>).
                        </div>
                        {(order.cashfreeOrderId || order.razorpayOrderId) && (
                          <button
                            type="button"
                            disabled={syncingPaymentId === order._id}
                            onClick={(e) => {
                              e.stopPropagation()
                              handleSyncPendingPayment(order)
                            }}
                            style={{
                              background: '#d97706',
                              color: '#fff',
                              border: 'none',
                              borderRadius: 6,
                              padding: '6px 12px',
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                              flexShrink: 0
                            }}
                          >
                            {syncingPaymentId === order._id ? 'Checking...' : 'Check Payment Now'}
                          </button>
                        )}
                      </div>
                    )}

                    {/* ── EXPANDED BODY ── */}
                    {isExpanded && (
                      <div className="oh-body">
                        {/* Pending Cancel Request Alert */}
                        {hasPendingCancel && order.status !== 'CANCELLED' && (
                          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '12px 16px', marginBottom: 14, fontSize: 13, color: '#92400e', lineHeight: 1.5 }}>
                            <div style={{ fontWeight: 800, marginBottom: 2 }}>⏳ Cancellation Request Pending Admin Approval</div>
                            <div>
                              Your cancellation request has been sent to Admin for review.
                              {order.cancelRequest?.reason && <> Reason: <strong>{order.cancelRequest.reason}</strong>.</>}
                            </div>
                            {order.cancelRequest?.estimatedRefundAmount > 0 && (
                              <div style={{ marginTop: 4, fontSize: 12, fontWeight: 700, color: '#166534' }}>
                                Once approved, your 95% refund (₹{Math.round(order.cancelRequest.estimatedRefundAmount).toLocaleString('en-IN')}) will be initiated automatically.
                              </div>
                            )}
                          </div>
                        )}

                        {/* Rejected Cancel Request Alert */}
                        {cancelReqStatus === 'REJECTED' && order.status !== 'CANCELLED' && (
                          <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 8, padding: '10px 14px', marginBottom: 14, fontSize: 12.5, color: '#334155' }}>
                            <strong>Cancellation Request Declined:</strong> {order.cancelRequest?.adminNote || 'This order remains active and in processing.'}
                          </div>
                        )}

                        {/* STEPPER / LIFECYCLE */}
                        {order.status === 'CANCELLED' ? (
                          <div>
                            <div className="oh-stepper-label" style={{ color: '#dc2626' }}>Order Status: Cancelled</div>
                            <div className="oh-stepper" style={{ maxWidth: 360, margin: '8px 0 16px' }}>
                              <div className="oh-step done cancelled-step">
                                <div className="oh-step-circle done">
                                  <svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"/></svg>
                                </div>
                                <div className="oh-step-label done">Order Placed</div>
                              </div>
                              <div className="oh-step done">
                                <div className="oh-step-circle" style={{ background: '#dc2626', color: 'white' }}>
                                  <svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12"/></svg>
                                </div>
                                <div className="oh-step-label" style={{ color: '#dc2626', fontWeight: 800 }}>Order Cancelled</div>
                              </div>
                            </div>

                            {/* Cancellation alert box */}
                            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '14px 16px', display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                              <div style={{ width: 28, height: 28, borderRadius: '50%', background: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#dc2626', fontWeight: 800, flexShrink: 0 }}>
                                ✕
                              </div>
                              <div style={{ fontSize: 13, color: '#991b1b', lineHeight: 1.5, flex: 1 }}>
                                <div style={{ fontWeight: 800, fontSize: 14, color: '#b91c1c', marginBottom: 2 }}>This order has been cancelled</div>
                                {order.refundReason && (
                                  <div style={{ marginTop: 2 }}>
                                    <span style={{ fontWeight: 600 }}>Reason:</span> {order.refundReason}
                                  </div>
                                )}
                                {order.refundAmount > 0 ? (
                                  <div style={{ marginTop: 6, fontWeight: 700, color: '#166534', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '6px 10px', borderRadius: 6 }}>
                                    ✓ Refund of ₹{Math.round(order.refundAmount).toLocaleString('en-IN')} initiated to your source payment method (Status: {order.refundStatus || 'PENDING'}).
                                  </div>
                                ) : (
                                  <div style={{ marginTop: 4, color: '#7f1d1d', fontSize: 12 }}>
                                    No payment was deducted or cash on delivery was not collected.
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="oh-stepper-label">Order Lifecycle Timeline</div>
                            <div className="oh-stepper">
                              {STATUS_STEPS.map((step, i) => {
                                const done = i <= statusIdx
                                const isLast = i === STATUS_STEPS.length - 1
                                return (
                                  <div key={step} className={`oh-step${done ? ' done' : ''}`}>
                                    <div className={`oh-step-circle${done ? ` done${isLast && statusIdx === 4 ? ' last' : ''}` : ' idle'}`}>
                                      {done
                                        ? <svg width="12" height="12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"/></svg>
                                        : i + 1
                                      }
                                    </div>
                                    <div className={`oh-step-label${done ? ` done${isLast && statusIdx === 4 ? ' last' : ''}` : ' idle'}`}>{step}</div>
                                  </div>
                                )
                              })}
                            </div>
                            {statusIdx < 4 && (
                              <div className="oh-eta">
                                <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
                                </svg>
                                Estimated Delivery: <b>{!isNaN(eta.getTime()) ? eta.toLocaleDateString('en-IN', { month:'short', day:'2-digit' }) : ''}</b>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="oh-divider" />

                        {/* FLIPKART STYLE SUMMARY BREAKDOWN */}
                        <div className="oh-section-label">Order Payment & Billing Summary</div>
                        <div className="oh-summary-grid">
                          <div>
                            <div className="oh-info-title">Order Price Breakdown</div>
                            <div style={{display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13}}>
                              <div style={{display: 'flex', justifyContent: 'space-between'}}>
                                <span style={{color: '#878787'}}>Product Total:</span>
                                <span style={{fontWeight: 600, color: '#212121'}}>₹{Math.round(safeNumber(order.productTotal || (order.totalEstimate - order.shippingCost - order.codCharge))).toLocaleString()}</span>
                              </div>
                              {order.couponDiscount > 0 && (
                                <div style={{display: 'flex', justifyContent: 'space-between'}}>
                                  <span style={{color: '#878787'}}>Coupon Discount ({order.couponCode}):</span>
                                  <span style={{fontWeight: 600, color: '#388e3c'}}>-₹{Math.round(safeNumber(order.couponDiscount)).toLocaleString()}</span>
                                </div>
                              )}
                              <div style={{display: 'flex', justifyContent: 'space-between'}}>
                                <span style={{color: '#878787'}}>Delivery Charges:</span>
                                <span style={{fontWeight: 600, color: '#212121'}}>₹{Math.round(safeNumber(order.shippingCost)).toLocaleString()}</span>
                              </div>
                              {order.codCharge > 0 && (
                                <div style={{display: 'flex', justifyContent: 'space-between'}}>
                                  <span style={{color: '#878787'}}>COD Collection Fee:</span>
                                  <span style={{fontWeight: 600, color: '#212121'}}>₹{Math.round(safeNumber(order.codCharge)).toLocaleString()}</span>
                                </div>
                              )}
                              {order.marketplaceFee > 0 && (
                                <div style={{display: 'flex', justifyContent: 'space-between'}}>
                                  <span style={{color: '#878787'}}>Marketplace Fee:</span>
                                  <span style={{fontWeight: 600, color: '#212121'}}>₹{Math.round(safeNumber(order.marketplaceFee)).toLocaleString()}</span>
                                </div>
                              )}
                              <div style={{height: 1, background: '#e0e0e0', margin: '4px 0'}} />
                              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 700}}>
                                <span>Total Payable Value:</span>
                                <span style={{color: '#2874f0'}}>₹{Math.round(safeNumber(order.totalEstimate)).toLocaleString()}</span>
                              </div>
                            </div>
                          </div>
                          
                          <div>
                            <div className="oh-info-title">Payment & Collection Details</div>
                            <div style={{display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13}}>
                              <div style={{display: 'flex', justifyContent: 'space-between'}}>
                                <span style={{color: '#878787'}}>Payment Mode:</span>
                                <span style={{fontWeight: 600, color: '#212121'}}>{order.paymentMethod === 'COD' ? 'Cash on Delivery (COD)' : order.paymentMethod}</span>
                              </div>
                              <div style={{display: 'flex', justifyContent: 'space-between'}}>
                                <span style={{color: '#878787'}}>Payment Status:</span>
                                <span style={{
                                  fontWeight: 700, 
                                  color: order.paymentStatus === 'PAID' ? '#059669' : '#d97706',
                                  textTransform: 'uppercase',
                                  fontSize: 12
                                }}>{order.paymentStatus}</span>
                              </div>
                              {order.paymentMethod === 'COD' && (
                                <>
                                  {(() => {
                                    const _tot = Math.round(safeNumber(order.totalEstimate) || 0)
                                    const _due = Math.round(safeNumber(order.codDueAmount) || 0)
                                    const _adv = Math.max(0, _tot - _due)
                                    const _pct = _tot > 0 ? Math.round((_adv / _tot) * 100) : 0
                                    return (
                                      <>
                                        <div style={{display: 'flex', justifyContent: 'space-between'}}>
                                          <span style={{color: '#878787'}}>COD Advance Paid ({_pct}%):</span>
                                          <span style={{fontWeight: 600, color: '#388e3c'}}>₹{_adv.toLocaleString()}</span>
                                        </div>
                                        <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 14, fontWeight: 700}}>
                                          <span style={{color: '#d97706'}}>Remaining Cash on Delivery:</span>
                                          <span style={{color: '#d97706'}}>₹{_due.toLocaleString()}</span>
                                        </div>
                                      </>
                                    )
                                  })()}
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="oh-divider" />

                        {/* INFO GRID */}
                        <div>
                          <div className="oh-section-label">Order Details</div>
                          <div className="oh-info-grid">
                            <div className="oh-info-card">
                              <div className="oh-info-title">Customer</div>
                              <div className="oh-info-row"><b>{order.customer?.name}</b></div>
                              {order.customer?.phone && <div className="oh-info-row">{order.customer.phone}</div>}
                              {order.customer?.email && <div className="oh-info-row">{order.customer.email}</div>}
                            </div>
                            <div className="oh-info-card">
                              <div className="oh-info-title">Identifiers</div>
                              <div className="oh-info-row">Order ID: <span className="oh-mono">{order._id}</span></div>
                              {order.billId && <div className="oh-info-row">Invoice Link ID: <span className="oh-mono">{order.billId}</span></div>}
                              <div className="oh-info-row" style={{ marginTop:4 }}>Placed: {fmtIST(order.createdAt)}</div>
                              <div className="oh-info-row">Updated: {fmtIST(order.updatedAt)}</div>
                            </div>
                            {(order.shipping?.waybill || order.delhiveryWaybill || order.shadowfaxAwb) && (() => {
                              const provider = order.shipping?.provider || (order.shadowfaxAwb ? 'SHADOWFAX' : 'DELHIVERY');
                              const isShadowfax = provider === 'SHADOWFAX';
                              const providerLabel = isShadowfax ? 'Shadowfax Express' : 'Delhivery Express';
                              const waybill = order.shipping?.waybill || (isShadowfax ? order.shadowfaxAwb : order.delhiveryWaybill);
                              const trackUrl = order.shipping?.trackingUrl || (isShadowfax ? `https://tracker.shadowfax.in/#/track/${waybill}/Fwd` : `https://www.delhivery.com/track/package/${waybill}`);
                              return (
                                <div className="oh-info-card" style={{ background: '#f8faff', border: '1px solid #dbeafe' }}>
                                  <div className="oh-info-title" style={{ color: '#1e40af', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <span>Courier Tracking</span>
                                    <span style={{ fontSize: 10, background: '#dbeafe', color: '#1e40af', padding: '2px 6px', borderRadius: 4, fontWeight: 800 }}>{providerLabel}</span>
                                  </div>
                                  <div className="oh-info-row">Tracking / Waybill: <b className="oh-mono" style={{ color: '#1e3a8a' }}>{waybill}</b></div>
                                  {order.shipping?.status && (
                                    <div className="oh-info-row" style={{ color: '#0369a1', fontWeight: 600 }}>
                                      Courier Status: <b style={{ textTransform: 'capitalize' }}>{order.shipping.status}</b>
                                    </div>
                                  )}
                                  <div style={{ marginTop: 8 }}>
                                    <a
                                      href={trackUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      style={{
                                        display: 'inline-flex', alignItems: 'center', gap: 6,
                                        padding: '6px 14px', borderRadius: 6, background: '#2563eb',
                                        color: '#fff', fontSize: 12, fontWeight: 700, textDecoration: 'none'
                                      }}
                                    >
                                      <span>🚚</span> Track on {isShadowfax ? 'Shadowfax' : 'Delhivery'} ↗
                                    </a>
                                  </div>
                                </div>
                              );
                            })()}
                            {order.shippingAddress?.line1 && (
                              <div className="oh-info-card" style={{ gridColumn:'1/-1' }}>
                                <div className="oh-info-title">Delivery Address</div>
                                <div className="oh-info-row">
                                  <b>{order.shippingAddress.line1}</b>
                                  {order.shippingAddress.line2 && <div>{order.shippingAddress.line2}</div>}
                                  <div>{order.shippingAddress.city}, {order.shippingAddress.state} — {order.shippingAddress.pincode}</div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="oh-divider" />

                        {/* ITEMS */}
                        <div>
                          <div className="oh-items-label">Items Ordered ({order.items.length})</div>
                          <div className="oh-items-list">
                            {order.items.map((item, i) => {
                              const pid = orderLineProductId(item)
                              const isOrderFeedbackDone = !!(order.feedbackRating && order.feedbackRating > 0)
                              const canRateProduct = ['DELIVERED', 'FULFILLED'].includes(order.status) && !!pid
                              const already = (pid && reviewedProductIds.has(pid)) || isOrderFeedbackDone
                              
                              const getAttrs = (attr) => {
                                if (!attr) return {};
                                return attr instanceof Map ? Object.fromEntries(attr) : attr;
                              };
                              const displayAttributes = getAttrs(item.attributes);
                              const hasAttributes = displayAttributes && Object.entries(displayAttributes).filter(([, v]) => v).length > 0;

                              return (
                                <div key={i} className="oh-item" style={{ cursor: 'default', flexDirection: 'column', alignItems: 'stretch' }}>
                                  <div
                                    className="oh-item-row"
                                    onClick={() => { if (pid) navigate(`/products/${pid}`) }}
                                    style={{ cursor: pid ? 'pointer' : 'default' }}
                                  >
                                    <div className="oh-item-img">
                                      {item.image
                                        ? <img src={getImageUrl(item.image, 100)} alt={item.name} loading="lazy" width="50" height="50" />
                                        : <div className="oh-item-placeholder" />
                                      }
                                    </div>
                                    <div style={{ flex:1, minWidth:0 }}>
                                      <div className="oh-item-name">
                                        {item.name}
                                        {hasAttributes && (
                                          <span style={{ marginLeft: 8, color: '#878787', fontSize: '0.9em', fontWeight: 500 }}>
                                            ({Object.values(displayAttributes).filter(v => v).map(v => String(v).toUpperCase()).join(', ')})
                                          </span>
                                        )}
                                      </div>
                                      <div className="oh-item-meta" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                                        <span className="oh-item-qty">Qty: {item.quantity} · ₹{Math.round(item.price)} each</span>
                                      </div>
                                    </div>
                                    <div className="oh-item-price">₹{Math.round(safeNumber(safeNumber(item.price) * safeNumber(item.quantity))).toLocaleString()}</div>
                                  </div>
                                  {canRateProduct && (
                                    <div className="oh-rate-row" onClick={(e) => e.stopPropagation()}>
                                      {already ? (
                                        <span className="oh-rate-done">✓ Feedback & Rating Recorded</span>
                                      ) : (
                                        <>
                                          <span className="oh-rate-lbl">Rate product</span>
                                          <div className="oh-rate-stars">
                                            {[1, 2, 3, 4, 5].map((star) => (
                                              <button
                                                key={star}
                                                type="button"
                                                className="oh-rate-star"
                                                title={`${star} stars`}
                                                onClick={async () => {
                                                  try {
                                                    await api.post(`/api/products/${pid}/reviews`, { rating: star, comment: '' })
                                                    markProductReviewed(pid)
                                                    notify('Thanks for rating this product', 'success')
                                                  } catch (err) {
                                                    const code = err?.response?.data?.error
                                                    notify(code === 'not_eligible' ? 'You can rate after this item is on a delivered order' : (err?.response?.data?.error || 'Could not save rating'), 'error')
                                                  }
                                                }}
                                              >
                                                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .587l3.668 7.431L24 9.748l-6 5.848L19.335 24 12 19.771 4.665 24 6 15.596 0 9.748l8.332-1.73z"/></svg>
                                              </button>
                                            ))}
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>

                        {/* DELIVERY FEEDBACK & RATING */}
                        {['DELIVERED', 'FULFILLED'].includes(order.status) && (
                          <>
                            <div className="oh-divider" />
                            <div>
                              <div className="oh-section-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                                <span>Delivery Experience & Feedback</span>
                                {order.feedbackRating && (
                                  <span style={{ fontSize: 11, fontWeight: 700, color: '#059669', background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '2px 8px', borderRadius: 999 }}>
                                    ✓ Feedback Recorded
                                  </span>
                                )}
                              </div>

                              {order.feedbackRating ? (
                                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: 16 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                    <div style={{ display: 'flex', gap: 4 }}>
                                      {[1, 2, 3, 4, 5].map((star) => (
                                        <svg
                                          key={star}
                                          viewBox="0 0 24 24"
                                          fill={star <= order.feedbackRating ? '#f59e0b' : '#e2e8f0'}
                                          width="18"
                                          height="18"
                                        >
                                          <path d="M12 .587l3.668 7.431L24 9.748l-6 5.848L19.335 24 12 19.771 4.665 24 6 15.596 0 9.748l8.332-1.73z" />
                                        </svg>
                                      ))}
                                    </div>
                                    <span style={{ fontSize: 13, fontWeight: 700, color: RATING_EMOTIONS[order.feedbackRating]?.color || '#059669' }}>
                                      {order.feedbackRating}/5 — {RATING_EMOTIONS[order.feedbackRating]?.text || 'Delivered'} {RATING_EMOTIONS[order.feedbackRating]?.emoji}
                                    </span>
                                    {order.feedbackAt && (
                                      <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 'auto' }}>
                                        Reviewed on {fmtDate(order.feedbackAt)}
                                      </span>
                                    )}
                                  </div>

                                  {Array.isArray(order.feedbackTags) && order.feedbackTags.length > 0 && (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                                      {order.feedbackTags.map((t, idx) => (
                                        <span
                                          key={idx}
                                          style={{
                                            fontSize: 11,
                                            fontWeight: 600,
                                            padding: '3px 10px',
                                            borderRadius: 999,
                                            background: '#ecfdf5',
                                            color: '#065f46',
                                            border: '1px solid #a7f3d0'
                                          }}
                                        >
                                          {t}
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  {order.feedbackComment && (
                                    <div style={{ marginTop: 10, fontSize: 13, color: '#334155', fontStyle: 'italic', background: 'white', padding: '10px 14px', borderRadius: 6, border: '1px solid #f1f5f9' }}>
                                      "{order.feedbackComment}"
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div style={{ background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)', border: '1px solid #bbf7d0', borderRadius: 8, padding: 16 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                                    <div>
                                      <div style={{ fontSize: 14, fontWeight: 700, color: '#166534', display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <span>🎉 Order Delivered!</span>
                                        <span style={{ fontSize: 12, fontWeight: 500, color: '#15803d' }}>How was your delivery & product experience?</span>
                                      </div>
                                      <div style={{ fontSize: 12, color: '#166534', marginTop: 2 }}>
                                        Rate now to share feedback with our artisans and delivery teams.
                                      </div>
                                    </div>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                      <div style={{ display: 'flex', gap: 4 }}>
                                        {[1, 2, 3, 4, 5].map((star) => (
                                          <button
                                            key={star}
                                            type="button"
                                            title={`Rate ${star} Star`}
                                            onClick={() => handleOpenFeedback(order, star)}
                                            style={{
                                              background: 'white',
                                              border: '1px solid #cbd5e1',
                                              borderRadius: 4,
                                              width: 32,
                                              height: 32,
                                              display: 'flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              cursor: 'pointer',
                                              transition: 'all .15s'
                                            }}
                                            onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#f59e0b'; e.currentTarget.style.transform = 'scale(1.1)'; }}
                                            onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.transform = 'scale(1)'; }}
                                          >
                                            <svg viewBox="0 0 24 24" fill="#f59e0b" width="16" height="16">
                                              <path d="M12 .587l3.668 7.431L24 9.748l-6 5.848L19.335 24 12 19.771 4.665 24 6 15.596 0 9.748l8.332-1.73z" />
                                            </svg>
                                          </button>
                                        ))}
                                      </div>
                                      <button
                                        type="button"
                                        className="oh-btn"
                                        style={{ background: '#16a34a', color: 'white', padding: '8px 14px', fontSize: 11 }}
                                        onClick={() => handleOpenFeedback(order, 5)}
                                      >
                                        ⭐ Rate Order
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </>
                        )}

                        {/* ACTIONS ROW (INVOICE, TRACKING, HELP, CANCELLATION) */}
                        <div className="oh-divider" />
                        <div>
                          <div className="oh-section-label">Actions</div>
                          <div className="oh-action-row">
                            {['DELIVERED', 'FULFILLED'].includes(order.status) && (
                              order.feedbackRating ? (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 6,
                                    padding: '8px 14px',
                                    borderRadius: 2,
                                    background: '#ecfdf5',
                                    color: '#065f46',
                                    border: '1px solid #a7f3d0',
                                    fontSize: 11,
                                    fontWeight: 700,
                                    textTransform: 'uppercase'
                                  }}
                                >
                                  ✓ Feedback Submitted
                                </span>
                              ) : (
                                <button
                                  className="oh-btn outline"
                                  style={{ borderColor: '#16a34a', color: '#16a34a', background: '#f0fdf4' }}
                                  onClick={() => handleOpenFeedback(order, 5)}
                                >
                                  ⭐ Rate & Review
                                </button>
                              )
                            )}

                            {order.paymentStatus === 'PAID' && order.billId && (
                              <>
                                <button className="oh-btn green" onClick={() => {
                                  const t = localStorage.getItem('token')
                                  window.open(`${api.defaults.baseURL}/api/bills/${order.billId}/pdf?token=${t}`, '_blank')
                                }}>
                                  <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 10v6m0 0l-3-3m3 3l3-3M3 17v3a1 1 0 001 1h16a1 1 0 001-1v-3"/></svg>
                                  Invoice PDF
                                </button>
                                <button className="oh-btn outline" onClick={() => {
                                  const t = localStorage.getItem('token')
                                  window.open(`${api.defaults.baseURL}/api/bills/${order.billId}/html?token=${t}`, '_blank')
                                }}>
                                  Invoice HTML
                                </button>
                              </>
                            )}

                            {(order.shipping?.waybill || order.shadowfaxAwb || order.delhiveryWaybill) && (
                              <button className="oh-btn blue" onClick={() => {
                                const provider = order.shipping?.provider || (order.shadowfaxAwb ? 'SHADOWFAX' : 'DELHIVERY')
                                const waybill = order.shipping?.waybill || (provider === 'SHADOWFAX' ? order.shadowfaxAwb : order.delhiveryWaybill)
                                const fallbackUrl = provider === 'SHADOWFAX'
                                  ? `https://tracker.shadowfax.in/#/track/${waybill}/Fwd`
                                  : `https://www.delhivery.com/track/package/${waybill}`
                                const url = order.shipping?.trackingUrl || fallbackUrl
                                window.open(url, '_blank')
                              }}>
                                <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 8l4 4m0 0l-4 4m4-4H3"/></svg>
                                Track shipment
                              </button>
                            )}

                            <button className="oh-btn outline" onClick={() => handleOpenHelp(order)}>
                              🎧 Support Ticket
                            </button>

                            {canCancel && (
                              <button 
                                className="oh-btn outline" 
                                style={{borderColor: '#dc2626', color: '#dc2626'}}
                                onClick={() => handleOpenCancel(order._id)}
                              >
                                Cancel Order
                              </button>
                            )}
                          </div>
                        </div>

                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* SUPPORT TICKETS HUB MODAL */}
      {showTicketsModal && (
        <div className="oh-modal-overlay">
          <div className="oh-modal" style={{ maxWidth: 640 }}>
            {/* Modal Header */}
            <div className="oh-modal-header" style={{ padding: '14px 20px', background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 18 }}>🎧</span>
                <div>
                  <div className="oh-modal-title" style={{ fontSize: 16 }}>Support Helpdesk</div>
                  <div style={{ fontSize: 11, color: '#64748b' }}>We're here to assist with your orders, returns & payments</div>
                </div>
              </div>
              <button className="oh-modal-close" onClick={() => setShowTicketsModal(false)}>×</button>
            </div>

            {/* Modal Tabs */}
            <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#fafafa', padding: '0 16px' }}>
              <button
                type="button"
                className={`oh-tab-item${ticketTab === 'list' || ticketTab === 'detail' ? ' active' : ''}`}
                onClick={() => setTicketTab('list')}
              >
                My Tickets ({myTickets.length})
              </button>
              <button
                type="button"
                className={`oh-tab-item${ticketTab === 'create' ? ' active' : ''}`}
                onClick={() => {
                  setTicketTab('create')
                  if (!ticketSubject && orders.length > 0) {
                    setTicketOrderId(orders[0]._id)
                    setTicketSubject(`Help with Order #${orders[0].orderNumber || orders[0]._id.slice(-6).toUpperCase()}`)
                  }
                }}
              >
                ➕ Raise New Ticket
              </button>
            </div>

            <div className="oh-modal-body" style={{ maxHeight: '65vh', overflowY: 'auto', padding: '18px 20px' }}>
              {/* TAB 1: TICKETS LIST */}
              {ticketTab === 'list' && (
                <div>
                  {myTickets.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '36px 12px' }}>
                      <div style={{ fontSize: 36, marginBottom: 8 }}>🎫</div>
                      <div style={{ fontWeight: 700, fontSize: 15, color: '#1e293b' }}>No Support Tickets</div>
                      <p style={{ fontSize: 13, color: '#64748b', maxWidth: 360, margin: '6px auto 16px' }}>
                        You don't have any support queries. Have an issue with an order, delivery or refund?
                      </p>
                      <button
                        type="button"
                        className="oh-btn violet"
                        onClick={() => setTicketTab('create')}
                      >
                        ➕ Raise a Support Ticket
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {myTickets.map((t) => {
                        const isResolved = t.status === 'Resolved' || t.status === 'Closed'
                        const statusColors = {
                          Open: { bg: '#fef3c7', text: '#92400e', border: '#fde68a' },
                          'In Progress': { bg: '#eff6ff', text: '#1e40af', border: '#bfdbfe' },
                          Resolved: { bg: '#ecfdf5', text: '#065f46', border: '#a7f3d0' },
                          Closed: { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' }
                        }
                        const sc = statusColors[t.status] || statusColors.Open

                        return (
                          <div
                            key={t._id}
                            onClick={() => handleSelectTicket(t)}
                            style={{
                              border: '1px solid #e2e8f0',
                              borderRadius: 8,
                              padding: '14px 16px',
                              cursor: 'pointer',
                              background: 'white',
                              transition: 'all 0.15s'
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#4f46e5'; e.currentTarget.style.transform = 'translateY(-1px)' }}
                            onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.transform = 'translateY(0)' }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 4 }}>
                              <span style={{ fontSize: 11, fontWeight: 700, color: '#4f46e5', textTransform: 'uppercase' }}>
                                {t.category}
                              </span>
                              <span
                                style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: 999,
                                  background: sc.bg,
                                  color: sc.text,
                                  border: `1px solid ${sc.border}`
                                }}
                              >
                                {t.status}
                              </span>
                            </div>
                            <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a', marginBottom: 6 }}>
                              {t.subject}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: '#64748b' }}>
                              <span>
                                {t.order?.orderNumber ? `Order #${t.order.orderNumber}` : (t.order ? `Order #${t.order._id?.slice(-6).toUpperCase()}` : 'General Inquiry')}
                              </span>
                              <span>{fmtDate(t.createdAt)} · {t.messages?.length || 0} msg{(t.messages?.length !== 1 ? 's' : '')}</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: TICKET DETAIL & WHATSAPP-THEMED CHAT */}
              {ticketTab === 'detail' && activeTicket && (
                <div style={{ display: 'flex', flexDirection: 'column', height: '560px', borderRadius: 12, overflow: 'hidden', border: '1px solid #d1d7db', background: '#efeae2', margin: '-4px -6px' }}>
                  {/* WhatsApp Green Top Bar */}
                  <div style={{ background: '#075e54', color: 'white', padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexShrink: 0, boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <button
                        type="button"
                        onClick={() => setTicketTab('list')}
                        style={{ background: 'none', border: 'none', color: 'white', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '4px' }}
                        title="Back to tickets"
                      >
                        ←
                      </button>
                      <div style={{ position: 'relative' }}>
                        <SupportGirlAvatar size={40} />
                        <span style={{ position: 'absolute', bottom: 1, right: 1, width: 10, height: 10, background: '#22c55e', border: '2px solid #075e54', borderRadius: '50%' }} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: 14, color: 'white', display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>Priya • Customer Support</span>
                          <span style={{ fontSize: 9, background: '#128c7e', color: '#e0f2fe', padding: '1px 6px', borderRadius: 4, textTransform: 'uppercase', fontWeight: 800 }}>Official</span>
                        </div>
                        <div style={{ fontSize: 11, color: '#a7f3d0', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <span>online</span>
                          <span>•</span>
                          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{activeTicket.category}</span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      {activeTicket.status !== 'Resolved' && activeTicket.status !== 'Closed' && (
                        <button
                          type="button"
                          onClick={handleResolveTicket}
                          disabled={resolvingTicket}
                          style={{
                            background: '#25d366',
                            border: 'none',
                            color: '#064e3b',
                            fontSize: 10,
                            fontWeight: 800,
                            padding: '5px 12px',
                            borderRadius: 20,
                            cursor: 'pointer',
                            textTransform: 'uppercase',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.15)'
                          }}
                        >
                          {resolvingTicket ? '...' : '✓ Resolve'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Order & Issue Context Strip */}
                  <div style={{ background: '#f0f2f5', borderBottom: '1px solid #e2e8f0', padding: '6px 14px', fontSize: 11, color: '#54656f', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', flexShrink: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontWeight: 700, color: '#111b21' }}>Query:</span>
                      <span style={{ color: '#075e54', fontWeight: 600 }}>{activeTicket.subject}</span>
                    </div>
                    {activeTicket.order && (
                      <span style={{ fontWeight: 700, color: '#4b5563' }}>
                        Order #{activeTicket.order.orderNumber || (activeTicket.order._id ? activeTicket.order._id.slice(-6).toUpperCase() : '')}
                      </span>
                    )}
                  </div>

                  {/* WhatsApp Chat Canvas */}
                  <div
                    style={{
                      flex: 1,
                      overflowY: 'auto',
                      padding: '14px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                      backgroundColor: '#efeae2',
                      backgroundImage: `radial-gradient(#d1d7db 0.8px, transparent 0.8px)`,
                      backgroundSize: '16px 16px'
                    }}
                  >
                    {/* End to end encryption pill */}
                    <div style={{ textAlign: 'center', margin: '2px 0 6px' }}>
                      <span style={{ fontSize: 10, color: '#54656f', background: '#ffeecd', border: '1px solid #ffd27a', padding: '4px 12px', borderRadius: 8, display: 'inline-flex', alignItems: 'center', gap: 4, boxShadow: '0 1px 0.5px rgba(0,0,0,0.1)' }}>
                        🔒 Messages with support are end-to-end verified for your security
                      </span>
                    </div>

                    {activeTicket.messages?.map((msg, i) => {
                      const isUser = msg.senderModel === 'Customer'
                      const isMediaRequest = msg.messageType === 'MEDIA_REQUEST'

                      return (
                        <div
                          key={i}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: isUser ? 'flex-end' : 'flex-start',
                            gap: 2,
                            maxWidth: '85%',
                            alignSelf: isUser ? 'flex-end' : 'flex-start'
                          }}
                        >
                          {/* Sender Sub-label */}
                          {!isUser && (
                            <div style={{ fontSize: 10, fontWeight: 700, color: '#075e54', paddingLeft: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <SupportGirlAvatar size={16} />
                              <span>Priya • Support Team</span>
                            </div>
                          )}

                          {/* WhatsApp Bubble */}
                          <div
                            style={{
                              background: isUser ? '#d9fdd3' : '#ffffff',
                              color: '#111b21',
                              padding: '8px 12px',
                              borderRadius: isUser ? '10px 10px 2px 10px' : '10px 10px 10px 2px',
                              boxShadow: '0 1px 0.5px rgba(11,20,26,0.13)',
                              fontSize: 13,
                              lineHeight: 1.45,
                              wordBreak: 'break-word',
                              position: 'relative'
                            }}
                          >
                            {/* Media Request Card (Amazon Style) */}
                            {isMediaRequest ? (
                              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: 10, margin: '2px 0 6px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#b45309', fontWeight: 800, fontSize: 12, marginBottom: 4 }}>
                                  <span>📷 Photo / Video Verification Requested</span>
                                </div>
                                <div style={{ fontSize: 12, color: '#78350f', lineHeight: 1.4, marginBottom: 8 }}>
                                  {msg.mediaRequest?.prompt || msg.message}
                                </div>

                                {msg.mediaRequest?.status === 'FULFILLED' ? (
                                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6, padding: 8 }}>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: '#166534', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                                      <span>✓ Verification Media Submitted (Locked)</span>
                                    </div>
                                    {msg.mediaRequest.fulfilledUrl && (
                                      msg.mediaRequest.fulfilledMediaType === 'VIDEO' || msg.mediaRequest.fulfilledUrl.match(/\.(mp4|mov|webm)$/i) ? (
                                        <video controls src={msg.mediaRequest.fulfilledUrl} style={{ width: '100%', maxHeight: 180, borderRadius: 6, marginTop: 4 }} />
                                      ) : (
                                        <img
                                          src={msg.mediaRequest.fulfilledUrl}
                                          alt="Submitted media"
                                          style={{ width: '100%', maxHeight: 180, objectFit: 'contain', borderRadius: 6, marginTop: 4, cursor: 'pointer', background: '#ffffff' }}
                                          onClick={() => window.open(msg.mediaRequest.fulfilledUrl, '_blank')}
                                        />
                                      )
                                    )}
                                    <div style={{ fontSize: 10, color: '#15803d', marginTop: 4 }}>
                                      No further media can be uploaded for this request.
                                    </div>
                                  </div>
                                ) : (
                                  <div>
                                    <label
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 6,
                                        background: '#075e54',
                                        color: 'white',
                                        padding: '7px 14px',
                                        borderRadius: 6,
                                        fontSize: 11,
                                        fontWeight: 700,
                                        cursor: uploadingMediaMsgId === msg._id ? 'wait' : 'pointer',
                                        boxShadow: '0 1px 3px rgba(0,0,0,0.15)'
                                      }}
                                    >
                                      {uploadingMediaMsgId === msg._id ? (
                                        <span>Uploading Media... ⏳</span>
                                      ) : (
                                        <>
                                          <span>📸 Upload Photo / Video (Single Submission)</span>
                                          <input
                                            type="file"
                                            accept="image/*,video/*"
                                            disabled={uploadingMediaMsgId === msg._id}
                                            style={{ display: 'none' }}
                                            onChange={(e) => handleUploadMediaForRequest(e, msg._id)}
                                          />
                                        </>
                                      )}
                                    </label>
                                    <div style={{ fontSize: 10, color: '#92400e', marginTop: 4, fontStyle: 'italic' }}>
                                      * Note: Like Amazon, once uploaded this request will be fulfilled and locked.
                                    </div>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div>{msg.message}</div>
                            )}

                            {/* Attachments if any */}
                            {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
                              <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {msg.attachments.map((att, idx) => (
                                  att.match(/\.(mp4|mov|webm)$/i) ? (
                                    <video key={idx} controls src={att} style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 6 }} />
                                  ) : (
                                    <img
                                      key={idx}
                                      src={att}
                                      alt="attachment"
                                      style={{ maxWidth: '100%', maxHeight: 180, objectFit: 'contain', borderRadius: 6, cursor: 'pointer' }}
                                      onClick={() => window.open(att, '_blank')}
                                    />
                                  )
                                ))}
                              </div>
                            )}

                            {/* Timestamp & read ticks */}
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 2, fontSize: 10, color: '#667781' }}>
                              <span>{msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                              {isUser && (
                                <span style={{ color: '#53bdeb', fontWeight: 900, fontSize: 11 }} title="Read">✓✓</span>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  {/* WhatsApp Bottom Input Bar */}
                  <form onSubmit={handleSendTicketReply} style={{ background: '#f0f2f5', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8, borderTop: '1px solid #d1d7db', flexShrink: 0 }}>
                    <input
                      type="text"
                      placeholder="Type a message..."
                      value={ticketReply}
                      onChange={(e) => setTicketReply(e.target.value)}
                      required
                      style={{
                        flex: 1,
                        background: 'white',
                        border: '1px solid #e2e8f0',
                        borderRadius: 24,
                        padding: '10px 16px',
                        fontSize: 13,
                        outline: 'none',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                      }}
                    />
                    <button
                      type="submit"
                      disabled={sendingReply || !ticketReply.trim()}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: '50%',
                        background: '#00a884',
                        border: 'none',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: sendingReply || !ticketReply.trim() ? 'not-allowed' : 'pointer',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                        opacity: sendingReply || !ticketReply.trim() ? 0.6 : 1,
                        flexShrink: 0,
                        transition: 'all 0.15s'
                      }}
                      title="Send Message"
                    >
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                        <path d="M1.101 21.757L23.8 12.028 1.101 2.3 1 9.947l14.28 2.081L1 14.108z" />
                      </svg>
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 3: CREATE TICKET FORM */}
              {ticketTab === 'create' && (
                <form onSubmit={handleCreateTicket}>
                  {orders.length > 0 && (
                    <div className="oh-form-group">
                      <label className="oh-form-label">Related Order (Optional)</label>
                      <select
                        className="oh-form-input"
                        value={ticketOrderId}
                        onChange={(e) => {
                          const val = e.target.value
                          setTicketOrderId(val)
                          if (val) {
                            const o = orders.find(x => x._id === val)
                            if (o) setTicketSubject(`Help with Order #${o.orderNumber || o._id.slice(-6).toUpperCase()}`)
                          }
                        }}
                      >
                        <option value="">General Query (No specific order)</option>
                        {orders.map((o) => (
                          <option key={o._id} value={o._id}>
                            Order #{o.orderNumber || o._id.slice(-6).toUpperCase()} — {fmtDate(o.createdAt)} (₹{Math.round(safeNumber(o.totalEstimate)).toLocaleString()})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="oh-form-group">
                    <label className="oh-form-label">Query Category</label>
                    <select
                      className="oh-form-input"
                      value={ticketCategory}
                      onChange={(e) => setTicketCategory(e.target.value)}
                    >
                      <option value="Order Issue">Order Status / Delivery Issue</option>
                      <option value="Product Issue">Product Quality / Damage Query</option>
                      <option value="Payment Issue">Payment & Refund Queries</option>
                      <option value="Return/Refund">Return or Exchange Request</option>
                      <option value="General Query">General Customer Support</option>
                      <option value="Other">Other Query</option>
                    </select>
                  </div>

                  <div className="oh-form-group">
                    <label className="oh-form-label">Subject</label>
                    <input
                      type="text"
                      className="oh-form-input"
                      value={ticketSubject}
                      onChange={(e) => setTicketSubject(e.target.value)}
                      placeholder="e.g. Where is my delivery? / Damaged item received"
                      required
                    />
                  </div>

                  <div className="oh-form-group">
                    <label className="oh-form-label">Detailed Description</label>
                    <textarea
                      className="oh-form-input"
                      rows="4"
                      value={ticketDescription}
                      onChange={(e) => setTicketDescription(e.target.value)}
                      placeholder="Explain what happened in detail so our customer happiness team can help you resolve it quickly..."
                      required
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
                    <button type="button" className="oh-btn outline" onClick={() => setTicketTab('list')}>
                      Cancel
                    </button>
                    <button type="submit" className="oh-btn violet" disabled={submittingTicket}>
                      {submittingTicket ? 'Submitting...' : 'Submit Support Ticket'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DELIVERY FEEDBACK & REVIEW MODAL */}
      {showFeedbackModal && feedbackOrder && (
        <div className="oh-modal-overlay">
          <div className="oh-modal" style={{ maxWidth: 540 }}>
            <div className="oh-modal-header" style={{ background: '#f8fafc' }}>
              <div>
                <div className="oh-modal-title">Order Delivery Experience</div>
                <div style={{ fontSize: 11, color: '#64748b' }}>
                  Order #{feedbackOrder.orderNumber || feedbackOrder._id.slice(-6).toUpperCase()}
                </div>
              </div>
              <button className="oh-modal-close" onClick={() => setShowFeedbackModal(false)}>×</button>
            </div>

            <form onSubmit={handleSubmitFeedback}>
              <div className="oh-modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                {/* Overall Rating Section */}
                <div style={{ textAlign: 'center', padding: '10px 0 16px' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 }}>
                    How was your delivery experience?
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 8 }}>
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= (feedbackHover || feedbackRating)
                      return (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setFeedbackHover(star)}
                          onMouseLeave={() => setFeedbackHover(0)}
                          onClick={() => setFeedbackRating(star)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: 4,
                            transform: active ? 'scale(1.15)' : 'scale(1)',
                            transition: 'all 0.15s'
                          }}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill={active ? '#f59e0b' : '#cbd5e1'}
                            width="34"
                            height="34"
                          >
                            <path d="M12 .587l3.668 7.431L24 9.748l-6 5.848L19.335 24 12 19.771 4.665 24 6 15.596 0 9.748l8.332-1.73z" />
                          </svg>
                        </button>
                      )
                    })}
                  </div>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 800,
                      color: RATING_EMOTIONS[feedbackHover || feedbackRating]?.color || '#059669'
                    }}
                  >
                    {RATING_EMOTIONS[feedbackHover || feedbackRating]?.text} {RATING_EMOTIONS[feedbackHover || feedbackRating]?.emoji}
                  </div>
                </div>

                {/* Quick Feedback Tags */}
                <div className="oh-form-group">
                  <label className="oh-form-label">What stood out to you?</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {FEEDBACK_TAG_OPTIONS.map((tag) => {
                      const isSelected = feedbackTags.includes(tag)
                      return (
                        <div
                          key={tag}
                          className={`oh-tag-chip${isSelected ? ' active' : ''}`}
                          onClick={() => handleToggleTag(tag)}
                        >
                          <span>{tag}</span>
                          {isSelected && <span>✓</span>}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Feedback Comment */}
                <div className="oh-form-group">
                  <label className="oh-form-label">Detailed Comments & Experience</label>
                  <textarea
                    className="oh-form-input"
                    rows="3"
                    value={feedbackComment}
                    onChange={(e) => setFeedbackComment(e.target.value)}
                    placeholder="Tell us what you loved about the delivery, product quality, or packaging..."
                  />
                </div>

                {/* Products in this order */}
                {feedbackOrder.items?.length > 0 && (
                  <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #f1f5f9' }}>
                    <div className="oh-form-label" style={{ marginBottom: 10 }}>
                      Rate Items in this Order (Optional)
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {feedbackOrder.items.map((item, idx) => {
                        const pid = orderLineProductId(item)
                        const currentRate = itemRatings[pid] || 0
                        return (
                          <div
                            key={idx}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '8px 12px',
                              background: '#f8fafc',
                              borderRadius: 6,
                              border: '1px solid #e2e8f0'
                            }}
                          >
                            <div style={{ fontSize: 13, fontWeight: 600, color: '#1e293b', flex: 1, paddingRight: 10 }} className="truncate">
                              {item.name}
                            </div>
                            <div style={{ display: 'flex', gap: 4 }}>
                              {[1, 2, 3, 4, 5].map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => setItemRatings(prev => ({ ...prev, [pid]: s }))}
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}
                                >
                                  <svg
                                    viewBox="0 0 24 24"
                                    fill={s <= currentRate ? '#f59e0b' : '#cbd5e1'}
                                    width="18"
                                    height="18"
                                  >
                                    <path d="M12 .587l3.668 7.431L24 9.748l-6 5.848L19.335 24 12 19.771 4.665 24 6 15.596 0 9.748l8.332-1.73z" />
                                  </svg>
                                </button>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="oh-modal-footer">
                <button type="button" className="oh-modal-btn cancel" onClick={() => setShowFeedbackModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="oh-modal-btn save" disabled={submittingFeedback}>
                  {submittingFeedback ? 'Submitting...' : 'Submit Feedback'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CANCELLATION CONFIRM MODAL */}
      {showCancelModal && cancellingId && (
        <div className="oh-modal-overlay">
          <div className="oh-modal" style={{maxWidth: 440}}>
            <div className="oh-modal-header">
              <div className="oh-modal-title" style={{color: '#dc2626'}}>Request Order Cancellation</div>
              <button className="oh-modal-close" onClick={() => setShowCancelModal(false)}>×</button>
            </div>
            <form onSubmit={handleConfirmCancel}>
              <div className="oh-modal-body">
                <p style={{fontSize: 13, color: '#6b7280', marginBottom: 16, lineHeight: 1.5}}>
                  Are you sure you want to submit a cancellation request for this order?
                  <br />
                  <span style={{fontWeight: 700, color: '#212121'}}>Note:</span> Your request will be reviewed by Admin. Once approved, <strong>95%</strong> of your paid amount will be refunded to your original payment method in 2-5 business days (5% processing fee applies).
                </p>
                <div className="oh-form-group">
                  <label className="oh-form-label">Reason for cancellation</label>
                  <textarea 
                    className="oh-form-input" 
                    rows="3" 
                    value={cancelReason} 
                    onChange={e => setCancelReason(e.target.value)} 
                    placeholder="Optional: Please share your reason for cancelling."
                  />
                </div>
              </div>
              <div className="oh-modal-footer">
                <button type="button" className="oh-modal-btn cancel" onClick={() => setShowCancelModal(false)}>Keep Order</button>
                <button type="submit" className="oh-modal-btn save" style={{background: '#dc2626'}} disabled={loading}>
                  Submit Cancel Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}