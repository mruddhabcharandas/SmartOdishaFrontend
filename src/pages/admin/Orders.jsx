import React, { Fragment, useEffect, useState } from 'react'
import api from '../../lib/api'
import { io } from 'socket.io-client'
import { useToast } from '../../components/Toast'

export default function Orders({ defaultCancelStatus = '' }) {
  const { notify } = useToast()
  const [items, setItems] = useState([])
  const [status, setStatus] = useState('')
  const [cancelStatus, setCancelStatus] = useState(defaultCancelStatus)
  const [pendingCancelCount, setPendingCancelCount] = useState(0)
  const [adminNotes, setAdminNotes] = useState({})
  const [billQuery, setBillQuery] = useState('')
  const [billResults, setBillResults] = useState([])
  const [page, setPage] = useState(1)
  const [expandedId, setExpandedId] = useState(null)
  const limit = 20
  const [loading, setLoading] = useState(false)
  const [sendingId, setSendingId] = useState('')
  const [actionLoading, setActionLoading] = useState(null)
  const [syncingAll, setSyncingAll] = useState(false)

  useEffect(() => {
    setCancelStatus(defaultCancelStatus || '')
    if (defaultCancelStatus) setStatus('')
  }, [defaultCancelStatus])

  const load = async (p = 1) => {
    setLoading(true)
    try {
      const { data } = await api.get('/api/orders', {
        params: {
          status: status || undefined,
          cancelStatus: cancelStatus || undefined,
          page: p,
          limit
        }
      })
      setItems(data.items || [])
      setPendingCancelCount(Number(data.pendingCancelCount || 0))
      setPage(p)
    } catch {
      notify('Failed to load orders', 'error')
    } finally {
      setLoading(false)
    }
  }

  const approveCancelRequest = async (order) => {
    const orderNum = order.orderNumber || order._id.slice(-6).toUpperCase()
    const estRefund = order.cancelRequest?.estimatedRefundAmount || 0
    const confirmMsg = estRefund > 0
      ? `Approve cancellation for #${orderNum} and initiate 95% refund of ₹${estRefund.toLocaleString('en-IN')}?`
      : `Approve cancellation for #${orderNum} and restore stock?`
    if (!window.confirm(confirmMsg)) return

    setActionLoading(`${order._id}-cancel-approve`)
    try {
      const { data } = await api.post(`/api/orders/${order._id}/cancel-approve`, {
        adminNote: adminNotes[order._id] || ''
      })
      notify(data?.message || 'Cancellation approved & refund initiated!', 'success')
      setAdminNotes(prev => {
        const next = { ...prev }
        delete next[order._id]
        return next
      })
      load(page)
    } catch (err) {
      notify(err?.response?.data?.message || err?.response?.data?.error || 'Failed to approve cancellation', 'error')
    } finally {
      setActionLoading(null)
    }
  }

  const rejectCancelRequest = async (order) => {
    const note = (adminNotes[order._id] || '').trim()
    setActionLoading(`${order._id}-cancel-reject`)
    try {
      const { data } = await api.post(`/api/orders/${order._id}/cancel-reject`, {
        adminNote: note || 'Order is under processing and cannot be cancelled.'
      })
      notify(data?.message || 'Cancellation request rejected', 'info')
      setAdminNotes(prev => {
        const next = { ...prev }
        delete next[order._id]
        return next
      })
      load(page)
    } catch (err) {
      notify(err?.response?.data?.message || err?.response?.data?.error || 'Failed to reject request', 'error')
    } finally {
      setActionLoading(null)
    }
  }

  const createStandardShipment = async (id) => {
    try {
      notify('Creating Express shipment...', 'info')
      const { data } = await api.post(`/api/orders/${id}/shipment/create`)
      if (data.success) {
        notify(`${data.provider === 'SHADOWFAX' ? 'Shadowfax' : 'Delhivery'} shipment created! Waybill: ${data.waybill}`, 'success')
        load(page)
      }
    } catch (err) {
      notify(err.response?.data?.message || err.response?.data?.error || 'Failed to create shipment', 'error')
    }
  }

  const syncDelhiveryStatus = async (orderId) => {
    try {
      setActionLoading(`${orderId}-sync`)
      const { data } = await api.post(`/api/shipping/shipment/sync/${orderId}`)
      const provLabel = data?.provider === 'SHADOWFAX' ? 'Shadowfax' : 'Delhivery'
      if (data?.hasChanged) {
        notify(`Order status updated to ${data.orderStatus} from ${provLabel} (${data.courierStatus || data.delhiveryStatus})`, 'success')
      } else {
        notify(`${provLabel} status: ${data?.courierStatus || data?.delhiveryStatus || 'No change'}`, 'info')
      }
      load(page)
    } catch (err) {
      notify(err?.response?.data?.message || 'Failed to sync shipment status', 'error')
    } finally {
      setActionLoading(null)
    }
  }

  const syncAllDelhivery = async () => {
    try {
      setSyncingAll(true)
      const { data } = await api.post('/api/shipping/shipment/sync-all')
      notify(`Synced ${data.total || 0} active shipments (${data.updated || 0} updated)`, 'success')
      load(page)
    } catch (err) {
      notify('Failed to sync shipments', 'error')
    } finally {
      setSyncingAll(false)
    }
  }

  const handleDownloadLabel = (orderId, waybill) => {
    const token = localStorage.getItem('token') || localStorage.getItem('storeToken') || localStorage.getItem('partnerToken')
    window.open(`${api.defaults.baseURL}/api/orders/${orderId}/shipment/label/${waybill}?token=${token}`, '_blank')
  }

  useEffect(() => {
    const socket = io(import.meta.env.VITE_API_URL || 'http://localhost:5000');

    socket.on('connect', () => {
      socket.emit('join_admin');
    });

    socket.on('new_offline_order', (order) => {
      notify(`New Offline Payment Request from ${order.customer.name}`, 'info');
      load(page);
      try {
        const audio = new Audio('/notification.mp3');
        audio.play();
      } catch {}
    });

    socket.on('new_manual_payment', (order) => {
      notify(`New Manual Payment submitted by ${order.customer.name}`, 'info');
      load(page);
      try {
        const audio = new Audio('/notification.mp3');
        audio.play();
      } catch {}
    });

    socket.on('new_cancel_request', (payload) => {
      const ordLabel = payload?.orderNumber || String(payload?._id || '').slice(-6).toUpperCase();
      notify(`Cancellation Request for #${ordLabel} from ${payload?.customer?.name || payload?.requestedBy || 'User'}`, 'info');
      load(page);
      try {
        const audio = new Audio('/notification.mp3');
        audio.play();
      } catch {}
    });

    return () => socket.disconnect();
  }, [page, status, cancelStatus]);

  useEffect(() => { load(1) }, [status, cancelStatus])

  const update = async (id, s) => {
    setActionLoading(`${id}-${s}`)
    try {
      await api.patch(`/api/orders/${id}/status`, { status: s })
      load(page)
    } finally {
      setActionLoading(null)
    }
  }
  const toggle = (id) => setExpandedId(expandedId === id ? null : id)
  const sendInvoice = async (billId) => {
    try {
      setSendingId(billId)
      await api.post(`/api/bills/${billId}/send-email`)
      notify('Invoice email sent to customer', 'success')
    } catch (err) {
      notify(err?.response?.data?.error || 'Failed to send invoice email', 'error')
    } finally {
      setSendingId('')
    }
  }
  const searchBills = async () => {
    if (!billQuery.trim()) { setBillResults([]); return }
    try {
      const { data } = await api.get('/api/bills/search', { params: { q: billQuery } })
      setBillResults(data || [])
    } catch {
      setBillResults([])
    }
  }
  return (
    <>
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {cancelStatus === 'PENDING' ? 'Order Cancellation Approvals' : 'Orders'}
          </h1>
          <p className="text-sm text-gray-500">
            {cancelStatus === 'PENDING'
              ? 'Review pending cancellation requests. Approving cancels the order, restores stock, and generates the 95% refund.'
              : 'Manage store orders, cancellation approvals, and shipments.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex bg-white border border-gray-200 rounded-xl p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setCancelStatus('')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                !cancelStatus ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              All Orders
            </button>
            <button
              type="button"
              onClick={() => { setStatus(''); setCancelStatus('PENDING') }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                cancelStatus === 'PENDING'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-amber-700 hover:bg-amber-50'
              }`}
            >
              <span>⏳ Cancel Requests</span>
              {pendingCancelCount > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  cancelStatus === 'PENDING' ? 'bg-white text-amber-700' : 'bg-amber-100 text-amber-800'
                }`}>
                  {pendingCancelCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => { setStatus(''); setCancelStatus('ALL_REQUESTS') }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                cancelStatus === 'ALL_REQUESTS' ? 'bg-gray-900 text-white' : 'text-gray-600 hover:bg-gray-50'
              }`}
            >
              Cancel History
            </button>
          </div>

          <div className="relative">
            <select
              className="appearance-none bg-white border border-gray-200 text-gray-900 text-sm rounded-xl pl-4 pr-10 py-2.5 focus:ring-2 focus:ring-blue-500 outline-none shadow-sm transition-all"
              value={status}
              onChange={e => setStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="NEW">New</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="FULFILLED">Fulfilled</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
            </div>
          </div>
          <div className="relative">
            <input
              className="bg-white border border-gray-200 text-gray-900 text-sm rounded-xl pl-10 pr-4 py-2.5 w-52 outline-none focus:ring-2 focus:ring-blue-500 shadow-sm transition-all"
              placeholder="Search invoice no..."
              value={billQuery}
              onChange={e => setBillQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && searchBills()}
            />
            <svg className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </div>
          <button
            onClick={searchBills}
            className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest"
          >
            Search
          </button>
          <button
            onClick={syncAllDelhivery}
            disabled={syncingAll}
            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            title="Sync all active shipments (Shadowfax & Delhivery)"
          >
            <span>🔄</span> {syncingAll ? 'Syncing...' : 'Sync Tracking'}
          </button>
        </div>
      </div>

      {pendingCancelCount > 0 && cancelStatus !== 'PENDING' && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-black text-base flex-shrink-0">⏳</span>
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-amber-900">
                {pendingCancelCount} Order Cancellation Request{pendingCancelCount > 1 ? 's' : ''} Pending Approval
              </div>
              <div className="text-xs text-amber-800 mt-0.5">
                Refunds (95%) are paused until Admin reviews and approves each cancellation request.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => { setStatus(''); setCancelStatus('PENDING') }}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider shadow-xs self-start sm:self-auto"
          >
            Review Requests →
          </button>
        </div>
      )}
      {billResults.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-3xl overflow-hidden shadow-sm p-4">
          <div className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">Invoice Results</div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {billResults.map(b => (
              <div key={b._id} className="border rounded-2xl p-3 flex items-center justify-between">
                <div>
                  <div className="text-sm font-black text-gray-900">{b.invoiceNumber}</div>
                  <div className="text-[10px] text-gray-500">{b.customer?.name} • ₹{(b.payable || b.total).toLocaleString()}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const token = localStorage.getItem('token');
                      window.open(`${api.defaults.baseURL}/api/bills/${b._id}/pdf?token=${token}`, '_blank');
                    }}
                    className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors"
                    title="View PDF"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  </button>
                  <button
                    onClick={() => {
                      const token = localStorage.getItem('token');
                      window.open(`${api.defaults.baseURL}/api/bills/${b._id}/html?token=${token}`, '_blank');
                    }}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                    title="View HTML"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7h18M3 12h18M3 17h18" /></svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-3xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-gray-50/50 border-b border-gray-100 text-gray-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-6 py-4">Customer</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Amount</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan="5" className="px-6 py-8"><div className="h-4 bg-gray-100 rounded w-full"></div></td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-gray-400 italic font-medium">No orders found.</td>
                </tr>
              ) : (
                items.map(o => {
                  const isExpanded = expandedId === o._id;
                  const statusColors = {
                    FULFILLED: 'bg-emerald-50 text-emerald-700 border-emerald-100',
                    CANCELLED: 'bg-red-50 text-red-700 border-red-100',
                    CONFIRMED: 'bg-blue-50 text-blue-700 border-blue-100',
                    NEW: 'bg-amber-50 text-amber-700 border-amber-100',
                    PENDING_PAYMENT: 'bg-orange-50 text-orange-700 border-orange-200',
                    PENDING_CASH_APPROVAL: 'bg-purple-50 text-purple-700 border-purple-100'
                  };
                  const hasPendingCancel = o.cancelRequest?.status === 'PENDING';
                  const hasRejectedCancel = o.cancelRequest?.status === 'REJECTED';
                  return (
                    <Fragment key={o._id}>
                      <tr 
                        className={`group hover:bg-gray-50/50 transition-all cursor-pointer ${hasPendingCancel ? 'bg-amber-50/35' : isExpanded ? 'bg-gray-50/80' : ''}`}
                        onClick={() => toggle(o._id)}
                      >
                        <td className="px-6 py-4">
                          <div className="font-bold text-gray-900">{o.customer.name}</div>
                          <div className="text-[11px] text-gray-400 font-medium tracking-tight">
                            {o.customer.phone} {o.orderNumber ? `• #${o.orderNumber}` : ''}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${statusColors[o.status] || 'bg-gray-50 text-gray-600'}`}>
                              {o.status}
                            </span>
                            {hasPendingCancel && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                                ⏳ Cancel Request
                              </span>
                            )}
                            {hasRejectedCancel && o.status !== 'CANCELLED' && (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-gray-100 text-gray-500 border border-gray-200">
                                Cancel Declined
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="font-black text-gray-900">₹{o.totalEstimate.toLocaleString()}</div>
                          <div className="text-[10px] text-gray-400 font-bold">{o.items.length} items</div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-gray-600 font-medium">{new Date(o.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</div>
                          <div className="text-[10px] text-gray-400">{new Date(o.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {o.paymentStatus === 'PAID' && o.billId && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const token = localStorage.getItem('token');
                                  window.open(`${api.defaults.baseURL}/api/bills/${o.billId}/pdf?token=${token}`, '_blank');
                                }}
                                className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors"
                                title="View Bill"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                              </button>
                            )}
                            {o.paymentStatus === 'PAID' && o.billId && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const token = localStorage.getItem('token');
                                  window.open(`${api.defaults.baseURL}/api/bills/${o.billId}/html?token=${token}`, '_blank');
                                }}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                                title="View HTML Invoice"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 7h18M3 12h18M3 17h18" /></svg>
                              </button>
                            )}
                            {o.paymentStatus === 'PAID' && o.billId && (
                              <button
                                onClick={(e) => { e.stopPropagation(); sendInvoice(o.billId) }}
                                disabled={sendingId === o.billId}
                                className="p-2 text-violet-700 hover:bg-violet-50 rounded-xl transition-colors disabled:opacity-50"
                                title="Send Invoice Email"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                </svg>
                              </button>
                            )}
                            <div className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}>
                              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                            </div>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan="5" className="px-6 py-6 bg-gray-50/30">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-in fade-in slide-in-from-top-2 duration-300">
                              <div className="space-y-4">
                                <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400">Order Items</h4>
                                <div className="space-y-3">
                                  {o.items.map((it, idx) => (
                                    <div key={idx} className="flex items-center gap-4 bg-white p-3 rounded-2xl border border-gray-100 shadow-sm">
                                      <div className="w-12 h-12 bg-gray-50 rounded-xl border flex-shrink-0 flex items-center justify-center overflow-hidden">
                                        {it.image ? <img src={it.image} className="w-full h-full object-contain p-1" /> : <span className="text-[8px] text-gray-300 font-bold uppercase">No Img</span>}
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <div className="text-xs font-bold text-gray-900 truncate">{it.name}</div>
                                        {it.attributes && Object.entries(it.attributes instanceof Map ? Object.fromEntries(it.attributes) : it.attributes).length > 0 && (
                                          <div className="text-[9px] text-blue-600 font-bold uppercase tracking-widest mt-0.5">
                                            {Object.entries(it.attributes instanceof Map ? Object.fromEntries(it.attributes) : it.attributes).map(([k,v]) => `${k}: ${v}`).join(' • ')}
                                          </div>
                                        )}
                                        <div className="text-[10px] text-gray-500 font-medium">Qty: {it.quantity} × ₹{it.price}</div>
                                      </div>
                                      <div className="text-xs font-black text-gray-900">₹{it.lineTotal || (it.price * it.quantity)}</div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <div className="space-y-4">
                                <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400">Payment & Actions</h4>
                                <div className="bg-white p-5 rounded-3xl border border-gray-100 shadow-sm space-y-6">
                                  {/* Pending Cancellation Approval Card */}
                                  {hasPendingCancel && (
                                    <div
                                      onClick={e => e.stopPropagation()}
                                      className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-3"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-black uppercase tracking-wider text-amber-900">
                                          ⏳ Cancellation Request Pending Approval
                                        </span>
                                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-200/70 text-amber-900">
                                          By {o.cancelRequest?.requestedBy || 'customer'}
                                        </span>
                                      </div>
                                      <div className="text-xs text-amber-900 space-y-1">
                                        <div>
                                          <span className="font-bold">Reason:</span> {o.cancelRequest?.reason || 'No reason provided'}
                                        </div>
                                        {o.cancelRequest?.requestedAt && (
                                          <div className="text-[11px] text-amber-700">
                                            Requested on {new Date(o.cancelRequest.requestedAt).toLocaleString('en-IN')}
                                          </div>
                                        )}
                                        {o.cancelRequest?.estimatedRefundAmount > 0 ? (
                                          <div className="mt-2 p-2.5 rounded-xl bg-white border border-amber-200 text-emerald-800 font-bold">
                                            Refund upon approval (95%): ₹{Number(o.cancelRequest.estimatedRefundAmount).toLocaleString('en-IN')}
                                            <span className="block text-[10px] text-gray-500 font-medium">
                                              Gateway: {o.paymentGateway || (o.razorpayOrderId ? 'RAZORPAY' : 'CASHFREE')} · 5% cancellation deduction retained
                                            </span>
                                          </div>
                                        ) : (
                                          <div className="text-[11px] text-amber-800 font-semibold">
                                            No online advance payment detected — approving will cancel order & restore inventory stock.
                                          </div>
                                        )}
                                      </div>

                                      <input
                                        type="text"
                                        placeholder="Optional admin note (shown to customer if rejected)..."
                                        value={adminNotes[o._id] || ''}
                                        onChange={e => {
                                          const val = e.target.value
                                          setAdminNotes(prev => ({ ...prev, [o._id]: val }))
                                        }}
                                        className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-xs font-medium text-gray-800 outline-none focus:border-amber-500"
                                      />

                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <button
                                          type="button"
                                          disabled={actionLoading === `${o._id}-cancel-approve` || actionLoading === `${o._id}-cancel-reject`}
                                          onClick={() => approveCancelRequest(o)}
                                          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black uppercase tracking-wider shadow-xs disabled:opacity-50"
                                        >
                                          {actionLoading === `${o._id}-cancel-approve`
                                            ? 'Processing...'
                                            : o.cancelRequest?.estimatedRefundAmount > 0
                                            ? '✓ Approve & Refund (95%)'
                                            : '✓ Approve Cancel'}
                                        </button>
                                        <button
                                          type="button"
                                          disabled={actionLoading === `${o._id}-cancel-approve` || actionLoading === `${o._id}-cancel-reject`}
                                          onClick={() => rejectCancelRequest(o)}
                                          className="px-4 py-2.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 text-[11px] font-black uppercase tracking-wider disabled:opacity-50"
                                        >
                                          {actionLoading === `${o._id}-cancel-reject` ? 'Rejecting...' : '✕ Reject Request'}
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                  {o.status === 'CANCELLED' && (
                                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
                                      <div className="font-black uppercase tracking-wider">❌ Order Cancelled</div>
                                      {o.refundReason && <div>Reason: {o.refundReason}</div>}
                                      {o.refundAmount > 0 && (
                                        <div className="font-bold text-emerald-700">
                                          95% Refund: ₹{Number(o.refundAmount).toLocaleString('en-IN')} (Status: {o.refundStatus || 'PENDING'})
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                      <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Method</div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-lg">{o.paymentMethod === 'CASH' ? '💼' : '💳'}</span>
                                        <span className="text-xs font-black text-gray-900">
                                          {o.paymentMethod === 'CASH' ? 'Offline Payment' : `${o.paymentMethod || 'Online'} (${o.paymentGateway || 'PG'})`}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="space-y-1">
                                      <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Payment Status</div>
                                      <div className={`text-xs font-black uppercase tracking-widest ${o.paymentStatus === 'PAID' ? 'text-emerald-600' : ['PARTIAL', 'PARTIAL_PAID', 'PARTIALLY_PAID'].includes(o.paymentStatus) ? 'text-blue-600' : 'text-amber-600'}`}>
                                        {o.paymentStatus}
                                      </div>
                                    </div>
                                  </div>

                                  {['COD', 'COD_20'].includes(o.paymentMethod) && ['PARTIAL', 'PARTIAL_PAID'].includes(o.paymentStatus) && (
                                    <button 
                                      onClick={(e) => { 
                                        e.stopPropagation(); 
                                        api.patch(`/api/orders/${o._id}/finalize-cod`).then(()=>{ notify('COD finalized & bill generated','success'); load(page) }).catch((err)=>notify(err.response?.data?.message || 'Finalize failed','error'))
                                      }}
                                      className="w-full bg-blue-600 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-blue-100 hover:bg-blue-500 transition-all transform hover:-translate-y-0.5"
                                    >
                                      Finalize COD & Generate Bill
                                    </button>
                                  )}

                                  <div className="space-y-2">
                                    <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Order Lifecycle</div>
                                    <div className="grid grid-cols-2 gap-2">
                                      {o.status === 'NEW' && (
                                        <button
                                          onClick={(e)=>{ e.stopPropagation(); update(o._id, 'CONFIRMED').then(()=>notify('Order confirmed','success')).catch(()=>notify('Failed to confirm','error')) }}
                                          disabled={actionLoading === `${o._id}-CONFIRMED`}
                                          className="px-4 py-2 rounded-xl text-[10px] font-bold border bg-white hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-100 transition-all disabled:opacity-50"
                                        >
                                          {actionLoading === `${o._id}-CONFIRMED` ? 'Confirming...' : 'Confirm Order'}
                                        </button>
                                      )}
                                      
                                      {['CONFIRMED', 'PROCESSING', 'PACKED'].includes(o.status) && (
                                        <button
                                          onClick={(e)=>{ 
                                            e.stopPropagation(); 
                                            setActionLoading(`${o._id}-PACK`);
                                            api.patch(`/api/orders/${o._id}/pack`).then(()=>{ notify('Marked as Packed','success'); load(page) }).catch(()=>notify('Failed to update','error')).finally(()=>setActionLoading(null)) 
                                          }}
                                          disabled={o.shipping?.status === 'PACKED' || actionLoading === `${o._id}-PACK`}
                                          className="px-4 py-2 rounded-xl text-[10px] font-bold border bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-100 transition-all disabled:opacity-40"
                                        >
                                          {actionLoading === `${o._id}-PACK` ? 'Packing...' : (o.shipping?.status === 'PACKED' ? 'Already Packed' : 'Mark Packed')}
                                        </button>
                                      )}

                                      {o.status === 'SHIPPED' && (
                                        <button
                                          onClick={(e)=>{ 
                                            e.stopPropagation(); 
                                            setActionLoading(`${o._id}-DELIVER`);
                                            api.patch(`/api/orders/${o._id}/deliver`).then(()=>{ notify('Marked Delivered','success'); load(page) }).catch(()=>notify('Failed to update','error')).finally(()=>setActionLoading(null)) 
                                          }}
                                          disabled={actionLoading === `${o._id}-DELIVER`}
                                          className="px-4 py-2 rounded-xl text-[10px] font-bold border bg-white hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-100 transition-all col-span-2 disabled:opacity-50"
                                        >
                                          {actionLoading === `${o._id}-DELIVER` ? 'Delivering...' : 'Mark Delivered'}
                                        </button>
                                      )}

                                      {!hasPendingCancel && !['DELIVERED', 'CANCELLED', 'FULFILLED', 'RETURNED', 'SHIPPED', 'OUT_FOR_DELIVERY'].includes(o.status) && !o.shipping?.waybill && !o.delhiveryOrderId && !o.delhiveryAwbNumber && !o.shiprocketOrderId && !o.shiprocketAwbNumber && (
                                        <button
                                          onClick={(e)=>{ e.stopPropagation(); approveCancelRequest(o) }}
                                          disabled={actionLoading === `${o._id}-cancel-approve`}
                                          className="px-4 py-2 rounded-xl text-[10px] font-bold border bg-white hover:bg-red-50 text-red-600 border-red-100 hover:bg-red-100 transition-all disabled:opacity-50"
                                        >
                                          {actionLoading === `${o._id}-cancel-approve` ? 'Cancelling...' : 'Cancel & Refund (95%)'}
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Shipping Integrated Actions */}
                                  <div className="space-y-3 pt-4 border-t border-gray-100">
                                    <div className="flex items-center justify-between">
                                      <div className="text-[10px] font-black text-blue-600 uppercase tracking-widest flex items-center gap-2">
                                        <span className="w-4 h-px bg-blue-200" />
                                        {o.shipping?.provider === 'SHADOWFAX' ? 'Shadowfax Express' : o.shipping?.waybill ? 'Delhivery Express' : 'Express Courier'}
                                      </div>
                                      {o.shipping?.waybill && (
                                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-600 text-[8px] font-black uppercase border border-emerald-100">
                                          {o.shipping?.provider || 'ACTIVE'}
                                        </span>
                                      )}
                                    </div>
                                    
                                    <div className="grid grid-cols-1 gap-2">
                                      {!o.shipping?.waybill ? (
                                        <button
                                          onClick={(e)=>{ e.stopPropagation(); setActionLoading(`${o._id}-SHIP`); createStandardShipment(o._id).finally(()=>setActionLoading(null)) }}
                                          disabled={hasPendingCancel || !['CONFIRMED', 'PACKED', 'SHIPPED'].includes(o.status) || actionLoading === `${o._id}-SHIP`}
                                          className="w-full bg-blue-600 text-white py-4 rounded-2xl text-[11px] font-black uppercase tracking-widest shadow-lg shadow-blue-100 hover:bg-blue-500 transition-all transform hover:-translate-y-0.5 disabled:opacity-40 disabled:transform-none"
                                        >
                                          {hasPendingCancel
                                            ? '⏸ Shipment Paused (Cancel Request Pending)'
                                            : actionLoading === `${o._id}-SHIP`
                                            ? '🚀 Creating Shipment...'
                                            : '🚀 Create Express Shipment'}
                                        </button>
                                      ) : (
                                        <div className="p-4 bg-blue-50 rounded-2xl border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                          <div>
                                            <div className="text-[8px] font-black text-blue-400 uppercase tracking-widest">
                                              {o.shipping?.provider === 'SHADOWFAX' ? 'Shadowfax AWB' : 'Delhivery Waybill'}
                                            </div>
                                            <div className="text-sm font-black text-blue-700">{o.shipping.waybill}</div>
                                            {o.shipping?.status && (
                                              <div className="text-[10px] font-bold text-slate-500 mt-0.5 flex items-center gap-1.5">
                                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block animate-pulse"></span>
                                                Status: <span className="text-blue-700 font-extrabold uppercase">{o.shipping.status}</span>
                                              </div>
                                            )}
                                          </div>
                                          <div className="flex flex-wrap items-center gap-2">
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                syncDelhiveryStatus(o._id);
                                              }}
                                              disabled={actionLoading === `${o._id}-sync`}
                                              className="px-3.5 py-2 bg-indigo-600 text-white text-[10px] font-black uppercase rounded-xl shadow-md hover:bg-indigo-500 transition-all flex items-center gap-1.5 disabled:opacity-50"
                                              title="Sync latest live status from courier"
                                            >
                                              <span>🔄</span> {actionLoading === `${o._id}-sync` ? 'Syncing...' : 'Sync'}
                                            </button>
                                            <button
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                handleDownloadLabel(o._id, o.shipping.waybill);
                                              }}
                                              className="px-4 py-2 bg-rose-600 text-white text-[10px] font-black uppercase rounded-xl shadow-md hover:bg-rose-500 transition-all flex items-center gap-1.5"
                                            >
                                              <span>🏷️</span> Print Label
                                            </button>
                                            {o.shipping.trackingUrl && (
                                              <a href={o.shipping?.provider === 'SHADOWFAX' ? `https://tracker.shadowfax.in/#/track/${o.shipping.waybill}/Fwd` : o.shipping.trackingUrl} target="_blank" rel="noreferrer" className="px-4 py-2 bg-blue-600 text-white text-[10px] font-black uppercase rounded-xl shadow-md hover:bg-blue-500 transition-all">Track</a>
                                            )}
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div className="pt-4 border-t border-gray-100">
                                    {/* User notes removed from main orders page as per request */}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    </>
  )
}
