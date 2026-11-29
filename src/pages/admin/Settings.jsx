import { useEffect, useState } from 'react'
import api from '../../lib/api'
import { useToast } from '../../components/Toast'

export default function Settings() {
  const { notify } = useToast()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [passData, setPassData] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [passLoading, setPassLoading] = useState(false)

  const [freeDeliveryAbove, setFreeDeliveryAbove] = useState('')
  const [supportWebhookUrl, setSupportWebhookUrl] = useState('')
  const [supportPhone, setSupportPhone] = useState('')
  const [supportEmail, setSupportEmail] = useState('')
  const [saveSettingsLoading, setSaveSettingsLoading] = useState(false)
  const [saveWebhookLoading, setSaveWebhookLoading] = useState(false)

  // Payment Gateways & Easy Split state
  const [cashfreeEnabled, setCashfreeEnabled] = useState(true)
  const [razorpayEnabled, setRazorpayEnabled] = useState(true)
  const [primaryPaymentGateway, setPrimaryPaymentGateway] = useState('RAZORPAY')
  const [autoFallbackPayment, setAutoFallbackPayment] = useState(true)
  const [easySplitEnabled, setEasySplitEnabled] = useState(true)
  const [splitSettlementMode, setSplitSettlementMode] = useState('ON_DELIVERY')
  const [savePaymentLoading, setSavePaymentLoading] = useState(false)

  // Delivery Channels state
  const [delhiveryEnabled, setDelhiveryEnabled] = useState(true)
  const [shadowfaxEnabled, setShadowfaxEnabled] = useState(true)
  const [primaryDeliveryChannel, setPrimaryDeliveryChannel] = useState('SHADOWFAX')
  const [autoFallbackDelivery, setAutoFallbackDelivery] = useState(true)
  const [saveCourierLoading, setSaveCourierLoading] = useState(false)

  // COD Charges state
  const [codAdvancePercent, setCodAdvancePercent] = useState('')
  const [shadowfaxCodFee, setShadowfaxCodFee] = useState('')
  const [delhiveryCodFeePercent, setDelhiveryCodFeePercent] = useState('')
  const [delhiveryCodFeeMin, setDelhiveryCodFeeMin] = useState('')
  const [delhiveryCodFeeMax, setDelhiveryCodFeeMax] = useState('')
  const [marketplaceFee, setMarketplaceFee] = useState('')
  const [saveCodLoading, setSaveCodLoading] = useState(false)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError('')
      try {
        const { data } = await api.get('/api/admin/settings')
        setData(data)
        setFreeDeliveryAbove(data.freeDeliveryAbove ?? '')
        setSupportWebhookUrl(data.supportWebhookUrl ?? '')
        setSupportPhone(data.supportPhone ?? '917978257002')
        setSupportEmail(data.supportEmail ?? 'support@smartodisha.in')

        setCashfreeEnabled(data.cashfreeEnabled !== false)
        setRazorpayEnabled(data.razorpayEnabled !== false)
        setPrimaryPaymentGateway(data.primaryPaymentGateway || 'RAZORPAY')
        setAutoFallbackPayment(data.autoFallbackPayment !== false)
        setEasySplitEnabled(data.easySplitEnabled !== false)
        setSplitSettlementMode(data.splitSettlementMode || 'ON_DELIVERY')

        setDelhiveryEnabled(data.delhiveryEnabled !== false)
        setShadowfaxEnabled(data.shadowfaxEnabled !== false)
        setPrimaryDeliveryChannel(data.primaryDeliveryChannel || 'SHADOWFAX')
        setAutoFallbackDelivery(data.autoFallbackDelivery !== false)

        setCodAdvancePercent(data.codAdvancePercent ?? 10)
        setShadowfaxCodFee(data.shadowfaxCodFee ?? 9)
        setDelhiveryCodFeePercent(data.delhiveryCodFeePercent ?? 5)
        setDelhiveryCodFeeMin(data.delhiveryCodFeeMin ?? 40)
        setDelhiveryCodFeeMax(data.delhiveryCodFeeMax ?? 100)
        setMarketplaceFee(data.marketplaceFee ?? 0)
      } catch (e) {
        setError('Could not load settings.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleToggleCashfree = (nextVal) => {
    if (!nextVal && !razorpayEnabled) {
      notify('Both payment gateways cannot be disabled at the same time', 'error')
      return
    }
    setCashfreeEnabled(nextVal)
    if (!nextVal && primaryPaymentGateway === 'CASHFREE') {
      setPrimaryPaymentGateway('RAZORPAY')
    }
  }

  const handleToggleRazorpay = (nextVal) => {
    if (!nextVal && !cashfreeEnabled) {
      notify('Both payment gateways cannot be disabled at the same time', 'error')
      return
    }
    setRazorpayEnabled(nextVal)
    if (!nextVal && primaryPaymentGateway === 'RAZORPAY') {
      setPrimaryPaymentGateway('CASHFREE')
    }
  }

  const handleToggleDelhivery = (nextVal) => {
    if (!nextVal && !shadowfaxEnabled) {
      notify('Both delivery channels cannot be disabled at the same time', 'error')
      return
    }
    setDelhiveryEnabled(nextVal)
    if (!nextVal && primaryDeliveryChannel === 'DELHIVERY') {
      setPrimaryDeliveryChannel('SHADOWFAX')
    }
  }

  const handleToggleShadowfax = (nextVal) => {
    if (!nextVal && !delhiveryEnabled) {
      notify('Both delivery channels cannot be disabled at the same time', 'error')
      return
    }
    setShadowfaxEnabled(nextVal)
    if (!nextVal && primaryDeliveryChannel === 'SHADOWFAX') {
      setPrimaryDeliveryChannel('DELHIVERY')
    }
  }

  const handleSavePaymentSettings = async () => {
    if (!cashfreeEnabled && !razorpayEnabled) {
      notify('At least one payment gateway must remain enabled', 'error')
      return
    }
    setSavePaymentLoading(true)
    try {
      const { data: resData } = await api.put('/api/admin/settings', {
        cashfreeEnabled,
        razorpayEnabled,
        primaryPaymentGateway,
        autoFallbackPayment,
        easySplitEnabled,
        splitSettlementMode
      })
      setData(prev => prev ? { ...prev, ...resData } : prev)
      setPrimaryPaymentGateway(resData.primaryPaymentGateway || primaryPaymentGateway)
      notify('Payment gateway & Easy Split settings updated', 'success')
    } catch (err) {
      notify(err.response?.data?.message || err.response?.data?.error || 'Failed to update payment settings', 'error')
    } finally {
      setSavePaymentLoading(false)
    }
  }

  const handleSaveCourierSettings = async () => {
    if (!delhiveryEnabled && !shadowfaxEnabled) {
      notify('At least one delivery channel must remain enabled', 'error')
      return
    }
    setSaveCourierLoading(true)
    try {
      const { data: resData } = await api.put('/api/admin/settings', {
        delhiveryEnabled,
        shadowfaxEnabled,
        primaryDeliveryChannel,
        autoFallbackDelivery
      })
      setData(prev => prev ? { ...prev, ...resData } : prev)
      setPrimaryDeliveryChannel(resData.primaryDeliveryChannel || primaryDeliveryChannel)
      notify('Delivery channel settings updated', 'success')
    } catch (err) {
      notify(err.response?.data?.message || err.response?.data?.error || 'Failed to update delivery channel settings', 'error')
    } finally {
      setSaveCourierLoading(false)
    }
  }

  const handleSaveDeliverySettings = async () => {
    if (freeDeliveryAbove === '' || isNaN(Number(freeDeliveryAbove))) {
      notify('Please enter a valid free delivery threshold', 'error')
      return
    }
    setSaveSettingsLoading(true)
    try {
      await api.put('/api/admin/settings', {
        freeDeliveryAbove: Number(freeDeliveryAbove)
      })
      notify('Delivery settings updated successfully', 'success')
      setData(prev => prev ? { ...prev, freeDeliveryAbove: Number(freeDeliveryAbove) } : null)
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to update delivery settings', 'error')
    } finally {
      setSaveSettingsLoading(false)
    }
  }

  const handleSaveCodSettings = async () => {
    const nums = {
      codAdvancePercent: Number(codAdvancePercent),
      shadowfaxCodFee: Number(shadowfaxCodFee),
      delhiveryCodFeePercent: Number(delhiveryCodFeePercent),
      delhiveryCodFeeMin: Number(delhiveryCodFeeMin),
      delhiveryCodFeeMax: Number(delhiveryCodFeeMax),
      marketplaceFee: Number(marketplaceFee)
    }
    for (const [key, val] of Object.entries(nums)) {
      if (isNaN(val) || val < 0) {
        notify(`Please enter a valid value for ${key}`, 'error')
        return
      }
    }
    if (nums.codAdvancePercent > 100 || nums.delhiveryCodFeePercent > 100) {
      notify('COD percentage values must be between 0 and 100', 'error')
      return
    }
    if (nums.delhiveryCodFeeMin > nums.delhiveryCodFeeMax) {
      notify('Delhivery COD minimum cannot be greater than maximum', 'error')
      return
    }
    setSaveCodLoading(true)
    try {
      await api.put('/api/admin/settings', nums)
      setData(prev => prev ? { ...prev, ...nums } : prev)
      notify('COD charge settings updated successfully', 'success')
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to update COD settings', 'error')
    } finally {
      setSaveCodLoading(false)
    }
  }

  const handleSaveWebhookSettings = async () => {
    setSaveWebhookLoading(true)
    try {
      await api.put('/api/admin/settings', {
        supportWebhookUrl,
        supportPhone: supportPhone.trim(),
        supportEmail: supportEmail.trim()
      })
      notify('Customer Support settings saved successfully', 'success')
      setData(prev => prev ? { ...prev, supportWebhookUrl, supportPhone, supportEmail } : null)
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to update support settings', 'error')
    } finally {
      setSaveWebhookLoading(false)
    }
  }

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    if (!passData.currentPassword || !passData.newPassword) {
      notify('All password fields are required', 'error')
      return
    }
    if (passData.newPassword.length < 6) {
      notify('New password must be at least 6 characters long', 'error')
      return
    }
    if (passData.newPassword !== passData.confirmPassword) {
      notify('Passwords do not match', 'error')
      return
    }

    try {
      setPassLoading(true)
      await api.put('/api/admin/change-password', {
        currentPassword: passData.currentPassword,
        newPassword: passData.newPassword
      })
      notify('Password updated successfully', 'success')
      setPassData({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to update password', 'error')
    } finally {
      setPassLoading(false)
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-gray-900">System settings</h1>
        <p className="text-xs text-gray-500 mt-1">
          Key details used on SmartOdisha bills, payment gateways, delivery channels, stock alerts, and profile security.
        </p>
      </div>

      {loading && <div className="text-sm text-gray-500">Loading settings…</div>}
      {error && <div className="text-sm text-red-600">{error}</div>}

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-3">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">
              Billing profile
            </div>
            <div className="text-sm text-gray-900 font-bold">{data.companyName}</div>
            {data.companyAddress && (
              <div className="text-xs text-gray-600 whitespace-pre-line leading-relaxed">
                {data.companyAddress}
              </div>
            )}
            {data.companyGst && (
              <div className="text-xs text-gray-700 font-medium">GSTIN: {data.companyGst}</div>
            )}
            <div className="text-xs text-gray-500 pt-2 space-y-1 border-t border-gray-50">
              {data.companyPhone && <div><strong>Phone:</strong> {data.companyPhone}</div>}
              {data.companyEmail && <div><strong>Email:</strong> {data.companyEmail}</div>}
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-3">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">
              Inventory
            </div>
            <div className="text-sm text-gray-900 font-medium">
              Low stock threshold:{' '}
              <span className="font-bold text-indigo-600">{data.lowStockThreshold}</span>
            </div>
            <div className="text-xs text-gray-500 leading-relaxed">
              Products with stock levels at or below this limit are marked as low stock for alerts.
            </div>
          </div>

          {/* Payment Gateways & Easy Split Control */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">
                Payment Gateways & Easy Split
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                Primary: {primaryPaymentGateway}
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <div className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    Razorpay + Route
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${data.razorpayConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {data.razorpayConfigured ? 'Configured' : 'Missing .env'}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-500">Supports UPI, Cards, NetBanking & Route Easy Split</div>
                </div>
                <input
                  type="checkbox"
                  checked={razorpayEnabled}
                  onChange={(e) => handleToggleRazorpay(e.target.checked)}
                  className="w-5 h-5 accent-indigo-600 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <div className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    Cashfree + Easy Split
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${data.cashfreeConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {data.cashfreeConfigured ? 'Configured' : 'Missing .env'}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-500">Supports PG Checkout & Easy Split Vendors</div>
                </div>
                <input
                  type="checkbox"
                  checked={cashfreeEnabled}
                  onChange={(e) => handleToggleCashfree(e.target.checked)}
                  className="w-5 h-5 accent-indigo-600 cursor-pointer"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Primary Payment Priority</label>
                <select
                  value={primaryPaymentGateway}
                  onChange={(e) => setPrimaryPaymentGateway(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                >
                  {razorpayEnabled && <option value="RAZORPAY">Razorpay (Primary)</option>}
                  {cashfreeEnabled && <option value="CASHFREE">Cashfree (Primary)</option>}
                </select>
              </div>

              <label className="flex items-center justify-between text-xs font-medium text-gray-700 pt-1">
                <span>Auto-fallback to backup gateway if primary fails</span>
                <input
                  type="checkbox"
                  checked={autoFallbackPayment}
                  onChange={(e) => setAutoFallbackPayment(e.target.checked)}
                  className="w-4 h-4 accent-indigo-600"
                />
              </label>

              <div className="border-t border-gray-100 pt-3 space-y-2">
                <label className="flex items-center justify-between text-xs font-bold text-gray-800">
                  <span>Enable Seller Easy Split / Route Auto-Payout</span>
                  <input
                    type="checkbox"
                    checked={easySplitEnabled}
                    onChange={(e) => setEasySplitEnabled(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
                {easySplitEnabled && (
                  <div>
                    <label className="text-[11px] font-medium text-gray-500 block mb-1">Split Settlement Mode</label>
                    <select
                      value={splitSettlementMode}
                      onChange={(e) => setSplitSettlementMode(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                      <option value="ON_DELIVERY">Hold Split Until Order Delivered (Recommended)</option>
                      <option value="INSTANT">Instant Split on Payment Capture</option>
                    </select>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-gray-500">
                Note: If one gateway is disabled, users are seamlessly routed to the active gateway. Both cannot be turned off together.
              </p>

              <button
                type="button"
                onClick={handleSavePaymentSettings}
                disabled={savePaymentLoading}
                className="w-full px-4 py-2.5 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition"
              >
                {savePaymentLoading ? 'Saving...' : 'Save Payment Gateway Settings'}
              </button>
            </div>
          </div>

          {/* Delivery Channel Routing Control */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">
                Delivery Channels
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                Primary: {primaryDeliveryChannel}
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <div className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    Shadowfax Express
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${data.shadowfaxConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {data.shadowfaxConfigured ? 'Configured' : 'Missing .env'}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-500">Forward B2C shipments, tracking & webhook sync</div>
                </div>
                <input
                  type="checkbox"
                  checked={shadowfaxEnabled}
                  onChange={(e) => handleToggleShadowfax(e.target.checked)}
                  className="w-5 h-5 accent-blue-600 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div>
                  <div className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    Delhivery Express
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${data.delhiveryConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {data.delhiveryConfigured ? 'Configured' : 'Missing .env'}
                    </span>
                  </div>
                  <div className="text-[11px] text-gray-500">Surface/Air express shipments & live tracking</div>
                </div>
                <input
                  type="checkbox"
                  checked={delhiveryEnabled}
                  onChange={(e) => handleToggleDelhivery(e.target.checked)}
                  className="w-5 h-5 accent-blue-600 cursor-pointer"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">Primary Courier Priority</label>
                <select
                  value={primaryDeliveryChannel}
                  onChange={(e) => setPrimaryDeliveryChannel(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  {shadowfaxEnabled && <option value="SHADOWFAX">Shadowfax (Primary)</option>}
                  {delhiveryEnabled && <option value="DELHIVERY">Delhivery (Primary)</option>}
                </select>
              </div>

              <label className="flex items-center justify-between text-xs font-medium text-gray-700 pt-1">
                <span>Auto-fallback to backup courier if unserviceable/fails</span>
                <input
                  type="checkbox"
                  checked={autoFallbackDelivery}
                  onChange={(e) => setAutoFallbackDelivery(e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>

              <p className="text-[11px] text-gray-500">
                Note: Each order always tracks on the exact courier platform it was shipped with. Both channels cannot be disabled together.
              </p>

              <button
                type="button"
                onClick={handleSaveCourierSettings}
                disabled={saveCourierLoading}
                className="w-full px-4 py-2.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition"
              >
                {saveCourierLoading ? 'Saving...' : 'Save Delivery Channel Settings'}
              </button>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-3">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">
              Delivery Settings
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">
                  Free Delivery Threshold (₹)
                </label>
                <input
                  type="number"
                  value={freeDeliveryAbove}
                  onChange={(e) => setFreeDeliveryAbove(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="e.g. 999"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveDeliverySettings}
                disabled={saveSettingsLoading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition"
              >
                {saveSettingsLoading ? 'Saving...' : 'Save Delivery Settings'}
              </button>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-3">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">
              COD Charges
            </div>
            <p className="text-[11px] text-gray-500 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              ℹ️ <strong>Note:</strong> COD advance is the amount collected online at checkout; the rest is collected on delivery. Shadowfax charges a flat COD fee, while Delhivery charges a percentage (with min/max caps).
            </p>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">
                    COD Advance Percent (%)
                  </label>
                  <input
                    type="number"
                    value={codAdvancePercent}
                    onChange={(e) => setCodAdvancePercent(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. 10"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">
                    Shadowfax COD Fee (₹ flat)
                  </label>
                  <input
                    type="number"
                    value={shadowfaxCodFee}
                    onChange={(e) => setShadowfaxCodFee(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. 9"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">
                    Delhivery COD Fee (%)
                  </label>
                  <input
                    type="number"
                    value={delhiveryCodFeePercent}
                    onChange={(e) => setDelhiveryCodFeePercent(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. 5"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">
                    Delhivery COD Min (₹)
                  </label>
                  <input
                    type="number"
                    value={delhiveryCodFeeMin}
                    onChange={(e) => setDelhiveryCodFeeMin(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. 40"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">
                    Delhivery COD Max (₹)
                  </label>
                  <input
                    type="number"
                    value={delhiveryCodFeeMax}
                    onChange={(e) => setDelhiveryCodFeeMax(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. 100"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">
                  Marketplace Fee (₹ flat per order)
                </label>
                <input
                  type="number"
                  value={marketplaceFee}
                  onChange={(e) => setMarketplaceFee(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="e.g. 5"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveCodSettings}
                disabled={saveCodLoading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition"
              >
                {saveCodLoading ? 'Saving...' : 'Save COD Settings'}
              </button>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">
                Customer Support Contact & Webhook
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Live Helpline
              </span>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">
                    Instant Assistance WhatsApp / Phone Number
                  </label>
                  <input
                    type="text"
                    value={supportPhone}
                    onChange={(e) => setSupportPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="e.g. 917978257002"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-600 block mb-1">
                    Support Help Email
                  </label>
                  <input
                    type="email"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="support@smartodisha.in"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600 block mb-1">
                  External Webhook URL (Slack, Discord, Bot, or CRM — optional)
                </label>
                <input
                  type="url"
                  value={supportWebhookUrl}
                  onChange={(e) => setSupportWebhookUrl(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Optional: leave blank if not using external webhook"
                />
              </div>
              <p className="text-[11px] text-gray-500 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                ℹ️ <strong>Note:</strong> The WhatsApp phone number & email appear on the User Support "Instant Assistance" helpline banner. Include country code (e.g. <code className="font-mono">91XXXXXXXXXX</code>). Leave Webhook blank if you do not use an external service.
              </p>
              <button
                type="button"
                onClick={handleSaveWebhookSettings}
                disabled={saveWebhookLoading}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 transition"
              >
                {saveWebhookLoading ? 'Saving...' : 'Save Support Settings'}
              </button>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4 md:col-span-2">
            <div className="text-xs font-bold text-gray-400 uppercase tracking-wide">
              Security - Change Password
            </div>
            <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
              <div className="space-y-1">
                <label className="text-xs font-medium text-gray-600 block">Current Password</label>
                <input
                  type="password"
                  value={passData.currentPassword}
                  onChange={(e) => setPassData(prev => ({ ...prev, currentPassword: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-600 block">New Password</label>
                  <input
                    type="password"
                    value={passData.newPassword}
                    onChange={(e) => setPassData(prev => ({ ...prev, newPassword: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-gray-600 block">Confirm New Password</label>
                  <input
                    type="password"
                    value={passData.confirmPassword}
                    onChange={(e) => setPassData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                    required
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={passLoading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition"
              >
                {passLoading ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      )}

      <div className="text-[10px] text-gray-400 leading-relaxed bg-gray-50 p-4 rounded-xl border border-gray-100">
        To modify the billing or inventory values, update the backend environment variables 
        (`COMPANY_*` and `LOW_STOCK_THRESHOLD`) and restart the service.
      </div>
    </div>
  )
}
