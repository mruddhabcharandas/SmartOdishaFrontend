import { useEffect, useState } from 'react'
import api from '../../lib/api'
import { useToast } from '../../components/Toast'
import ConfirmModal from '../../components/ConfirmModal'
import ImageUpload from '../../components/ImageUpload'
import VariantManagerPanel from '../../components/panel/VariantManagerPanel'

const emptyProductForm = {
  name: '', price: '', mrp: '', brandId: '', categoryId: '', subCategoryId: '', stock: '', weight: '', length: '', width: '', height: '', hsnCode: '', gst: '',
  imageUrls: [], description: '', highlights: [], highlightInput: '', specifications: [], specKey: '', specValue: '',
  store: '', section: '', variantDisplayType: 'selector'
}

export default function Products() {
  const { notify } = useToast()
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [q, setQ] = useState('')
  const [form, setForm] = useState({ ...emptyProductForm })
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [managingVariants, setManagingVariants] = useState(null)
  const [brands, setBrands] = useState([])
  const [categories, setCategories] = useState([])
  const [subcategories, setSubcategories] = useState([])
  const [stores, setStores] = useState([])
  const [openDropdown, setOpenDropdown] = useState(null)
  const limit = 10
  const [preview, setPreview] = useState('')
  const [showAddProduct, setShowAddProduct] = useState(false)

  const [loading, setLoading] = useState(false)
  const [approvalFilter, setApprovalFilter] = useState('ALL')
  const [pendingCount, setPendingCount] = useState(0)
  const [rejectModalProduct, setRejectModalProduct] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [reviewingId, setReviewingId] = useState('')

  const load = async (p=1) => {
    setLoading(true)
    try {
      const { data } = await api.get('/api/products', { params: { page:p, limit, q, approvalStatus: approvalFilter } })
      setItems(data.items || []); setTotal(data.total || 0); setPage(p)
      if (typeof data.pendingCount === 'number') setPendingCount(data.pendingCount)
    } finally { setLoading(false) }
  }
  useEffect(()=>{ load(1) }, [q, approvalFilter])

  const approveListing = async (p) => {
    setReviewingId(p._id)
    try {
      await api.patch(`/api/admin/products/${p._id}/approve`)
      notify(`"${p.name}" approved and published to user catalog`, 'success')
      if (viewing?._id === p._id) setViewing(null)
      load(page)
    } catch (err) {
      notify(err?.response?.data?.error || 'Failed to approve product', 'error')
    } finally {
      setReviewingId('')
    }
  }

  const submitRejectListing = async (e) => {
    e.preventDefault()
    if (!rejectModalProduct) return
    setReviewingId(rejectModalProduct._id)
    try {
      await api.patch(`/api/admin/products/${rejectModalProduct._id}/reject`, { reason: rejectReason })
      notify(`"${rejectModalProduct.name}" rejected`, 'success')
      if (viewing?._id === rejectModalProduct._id) setViewing(null)
      setRejectModalProduct(null)
      setRejectReason('')
      load(page)
    } catch (err) {
      notify(err?.response?.data?.error || 'Failed to reject product', 'error')
    } finally {
      setReviewingId('')
    }
  }

  useEffect(() => {
    api.get('/api/brands', { params: { active: true } }).then(({ data }) => setBrands(data || [])).catch(() => {})
  }, [])
  useEffect(() => {
    const brandId = editing ? editing.brandId : form.brandId;
    const params = { active: true };
    if (brandId) params.brand = brandId;
    api.get('/api/categories', { params }).then(({ data }) => setCategories(data || [])).catch(() => {})
  }, [form.brandId, editing?.brandId])
  const [lastCategoryId, setLastCategoryId] = useState(null)
  useEffect(() => {
    const categoryId = editing ? editing.categoryId : form.categoryId;
    if (categoryId) {
      api.get('/api/subcategories', { params: { category: categoryId, active: true } }).then(({ data }) => setSubcategories(data || [])).catch(() => {})
      
      // Auto load attributes from category only if category changed
      if (categoryId !== lastCategoryId) {
        const cat = categories.find(c => c._id === categoryId)
        if (cat && Array.isArray(cat.attributes) && cat.attributes.length > 0) {
          if (editing) {
            setEditing(prev => ({ ...prev, attributes: cat.attributes }))
          }
        }
        setLastCategoryId(categoryId)
      }
    } else {
      setSubcategories([])
      setLastCategoryId(null)
    }
  }, [form.categoryId, editing?.categoryId, categories, lastCategoryId])
  useEffect(() => {
    api.get('/api/stores').then(({ data }) => setStores(data || [])).catch(()=>{})
  }, [])

  const create = async (e) => {
    e.preventDefault()
    const stockNum = Number(form.stock)
    await api.post('/api/products', { 
      name: form.name,
      price: Number(form.price), 
      stock: Number.isFinite(stockNum) ? stockNum : 0, 
      weight: Number(form.weight || 0),
      length: Number(form.length || 0),
      width: Number(form.width || 0),
      height: Number(form.height || 0),
      gst: Number(form.gst||0), 
      mrp: form.mrp ? Number(form.mrp) : undefined,
      description: form.description || '',
      highlights: (form.highlights || []).map(h => String(h).trim()).filter(Boolean),
      specifications: (form.specifications || []).map(s => ({ key: String(s.key||'').trim(), value: String(s.value||'').trim() })).filter(s => s.key && s.value),
      images: form.imageUrls,
      brandId: form.brandId || undefined,
      categoryId: form.categoryId,
      subCategoryId: form.subCategoryId || undefined,
      store: form.store || '',
      section: form.section || '',
      hsnCode: form.hsnCode || '',
      attributes: [],
      variantDisplayType: form.variantDisplayType || 'selector',
      variants: []
    })
    setForm({ ...emptyProductForm }); setShowAddProduct(false); load(page); notify('Product added','success')
  }

  const reduceStock = async (id) => {
    const qty = Number(prompt('Reduce by quantity?')||'0')
    if (qty>0){ await api.patch(`/api/products/${id}/stock`, { quantity: qty }); load(page) }
  }

  const openEdit = (p) => {
    const ed = { 
      ...p, 
      brandId: p.brand?._id || p.brand || '',
      categoryId: p.category?._id || p.category || '',
      subCategoryId: p.subCategory?._id || p.subCategory || '',
      weight: p.weight || '',
      length: p.length || '',
      width: p.width || '',
      height: p.height || '',
      hsnCode: p.hsnCode || '',
      imageUrls: (p.images||[]).map(i=>i.url||i),
      attributes: Array.isArray(p.attributes) ? p.attributes : [],
      variants: (p.variants || []).map(v => ({
        ...v,
        attributes: v.attributes instanceof Map ? Object.fromEntries(v.attributes) : (v.attributes || {}),
        price: v.price || '',
        mrp: v.mrp || '',
        stock: v.stock || '',
        weight: v.weight || '',
        length: v.length || '',
        width: v.width || '',
        height: v.height || '',
        images: (v.images || []).map(i => i.url || i).join(', ')
      })),
      highlights: Array.isArray(p.highlights) ? p.highlights : [],
      highlightInput: '',
      specifications: Array.isArray(p.specifications) ? p.specifications.map(s => ({ key: s.key || '', value: s.value || '' })).filter(s => s.key && s.value) : [],
      specKey: '',
      specValue: '',
      variantDisplayType: p.variantDisplayType || 'selector'
    }
    setEditing(ed)
    return ed
  }
  const saveEdit = async (e) => {
    e.preventDefault()
    const payload = {
      name: editing.name,
      description: editing.description,
      price: Number(editing.price),
      brandId: editing.brandId,
      categoryId: editing.categoryId,
      subCategoryId: editing.subCategoryId || undefined,
      weight: Number(editing.weight || 0),
      length: Number(editing.length || 0),
      width: Number(editing.width || 0),
      height: Number(editing.height || 0),
      hsnCode: editing.hsnCode || '',
      gst: Number(editing.gst || 0),
      mrp: editing.mrp ? Number(editing.mrp) : undefined,
      highlights: (editing.highlights || []).map(h => String(h).trim()).filter(Boolean),
      specifications: (editing.specifications || []).map(s => ({ key: String(s.key||'').trim(), value: String(s.value||'').trim() })).filter(s => s.key && s.value),
      images: editing.imageUrls || [],
      store: editing.store || '',
      section: editing.section || '',
      attributes: editing.attributes || [],
      variantDisplayType: editing.variantDisplayType || 'selector',
      variants: (editing.variants || []).map(v => ({
        ...v,
        attributes: v.attributes instanceof Map ? Object.fromEntries(v.attributes) : v.attributes,
        price: Number(v.price),
        mrp: v.mrp ? Number(v.mrp) : undefined,
        weight: Number(v.weight || 0),
        length: Number(v.length || 0),
        width: Number(v.width || 0),
        height: Number(v.height || 0),
        images: (v.images || '').toString().split(',').map(s=>s.trim()).filter(Boolean).map(url => ({ url }))
      }))
    }
    // Remove stock from payload to prevent accidental reset to 0
    delete payload.stock;
    payload.variants.forEach(v => delete v.stock);

    await api.put(`/api/products/${editing._id}`, payload)
    setEditing(null); load(page); notify('Product updated','success')
  }
  const remove = (p) => setToDelete(p)
  const confirmDelete = async (password) => {
    if (!toDelete) return
    try {
      await api.delete(`/api/products/${toDelete._id}`, {
        headers: { 'X-Action-Password': password },
        data: { password }
      })
      setToDelete(null)
      load(page)
      notify('Product deleted', 'success')
    } catch (err) {
      notify(err.response?.data?.error || 'Failed to delete product', 'error')
      throw err
    }
  }

  return (
    <>
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 5px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
      `}</style>
      <div className="space-y-6 max-w-[1600px] mx-auto px-4 py-6">
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Product Catalogue</h1>
            <p className="text-xs text-gray-500 font-medium mt-0.5">Manage inventory, pricing, and variants</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowAddProduct(v => !v)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm border ${showAddProduct ? 'bg-gray-100 text-gray-800 border-gray-200 hover:bg-gray-200' : 'bg-gray-900 text-white border-gray-900 hover:bg-gray-800 shadow-md'}`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" /></svg>
              {showAddProduct ? 'Close add form' : 'Add New Product'}
            </button>
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <input
                placeholder="Search products..."
                className="bg-gray-50 border border-gray-200 text-gray-900 text-sm rounded-xl pl-10 pr-4 py-2.5 w-full outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                value={q}
                onChange={e => setQ(e.target.value)}
              />
              <svg className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className={`space-y-4 flex flex-col min-h-[320px] ${showAddProduct ? 'max-h-[min(48vh,480px)]' : 'max-h-[min(78vh,820px)]'}`}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-gray-400 mr-2">Catalogue ({total})</h3>
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'PENDING', label: `Pending Review${pendingCount > 0 ? ` (${pendingCount})` : ''}` },
                  { id: 'APPROVED', label: 'Approved' },
                  { id: 'REJECTED', label: 'Rejected' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setApprovalFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black transition-all border ${
                      approvalFilter === tab.id
                        ? tab.id === 'PENDING'
                          ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                          : 'bg-gray-900 text-white border-gray-900 shadow-sm'
                        : tab.id === 'PENDING' && pendingCount > 0
                          ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <span className="flex items-center gap-1.5 text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-100 uppercase">â— In Stock</span>
                <span className="flex items-center gap-1.5 text-[10px] font-black text-red-600 bg-red-50 px-2 py-1 rounded-lg border border-red-100 uppercase">â— Low Stock</span>
              </div>
            </div>
            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm flex flex-col flex-1">
              <div className="overflow-y-auto flex-1 custom-scrollbar">
                <table className="w-full text-sm border-collapse relative">
                  <thead className="bg-gray-50 text-gray-500 font-bold uppercase tracking-wider text-[10px] sticky top-0 z-10">
                    <tr>
                      <th className="px-6 py-4 text-left">Product Details</th>
                      <th className="px-6 py-4 text-left">Price & GST</th>
                      <th className="px-6 py-4 text-left">Stock</th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {!loading &&
                      items.map(p => (
                        <tr key={p._id} className="group hover:bg-gray-50/50 transition-all cursor-pointer" onClick={() => setViewing(p)}>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-4">
                              <div className="h-14 w-14 rounded-xl bg-gray-50 border border-gray-100 overflow-hidden flex items-center justify-center p-1" onClick={(e) => { e.stopPropagation(); if (p.images?.[0]?.url) setPreview(p.images[0].url) }}>
                                {p.images?.[0]?.url ? (
                                  <img src={p.images[0].url} alt={p.name} className="h-full w-full object-contain" />
                                ) : (
                                  <span className="text-[9px] text-gray-400 font-bold">NO IMG</span>
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-gray-900 truncate max-w-[240px] text-sm">
                                  {p.name}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                  <span className="text-[9px] text-blue-600 font-bold uppercase">{p.brand?.name || 'Unbranded'}</span>
                                  <span className="text-[9px] text-gray-400 font-medium">{p.category?.name || 'General'}</span>
                                  {p.store?.name && (
                                    <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 text-[9px] font-bold rounded border border-slate-200">
                                      Seller: {p.store.name}
                                    </span>
                                  )}
                                  {(p.approvalStatus === 'PENDING' || (p.isVerified === false && p.approvalStatus !== 'REJECTED')) ? (
                                    <span className="px-1.5 py-0.5 bg-amber-50 text-amber-700 text-[8px] font-black rounded uppercase border border-amber-200">
                                      Pending Review
                                    </span>
                                  ) : p.approvalStatus === 'REJECTED' ? (
                                    <span className="px-1.5 py-0.5 bg-rose-50 text-rose-700 text-[8px] font-black rounded uppercase border border-rose-200" title={p.rejectionReason || ''}>
                                      Rejected
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 text-[8px] font-black rounded uppercase border border-emerald-200">
                                      Live
                                    </span>
                                  )}
                                  {p.variants?.length > 0 && (
                                    <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[8px] font-black rounded uppercase border border-blue-100">
                                      {p.variants.length} Variants
                                    </span>
                                  )}
                                </div>
                                {p.variants?.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {p.variants.slice(0, 3).map((v, idx) => (
                                      <span key={idx} className="text-[8px] bg-gray-100 px-1 rounded text-gray-500 font-bold">
                                        ({Object.values(v.attributes instanceof Map ? Object.fromEntries(v.attributes) : (v.attributes || {})).join(', ')})
                                      </span>
                                    ))}
                                    {p.variants.length > 3 && <span className="text-[8px] text-gray-400">+{p.variants.length - 3} more</span>}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-bold text-gray-900">â‚¹{p.price.toLocaleString()}</div>
                            <div className="text-[10px] text-gray-400 font-medium">MRP: â‚¹{p.mrp?.toLocaleString()} Â· {p.gst}% GST</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className={`inline-flex flex-col px-3 py-1 rounded-lg border ${p.stock <= 5 ? 'bg-red-50 text-red-600 border-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                              <span className="text-xs font-bold">{p.stock}</span>
                              <span className="text-[8px] font-bold uppercase opacity-60">Units</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {(p.approvalStatus === 'PENDING' || p.approvalStatus === 'REJECTED' || p.isVerified === false) && (
                                <button
                                  type="button"
                                  disabled={reviewingId === p._id}
                                  onClick={(e) => { e.stopPropagation(); approveListing(p); }}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-black uppercase tracking-wider shadow-xs disabled:opacity-50"
                                >
                                  Approve
                                </button>
                              )}
                              {p.approvalStatus !== 'REJECTED' && (
                                <button
                                  type="button"
                                  disabled={reviewingId === p._id}
                                  onClick={(e) => { e.stopPropagation(); setRejectModalProduct(p); setRejectReason(p.rejectionReason || ''); }}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-black uppercase tracking-wider disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              )}
                            <div className="relative inline-block">
                              <button 
                                onClick={(e) => { e.stopPropagation(); setOpenDropdown(openDropdown === p._id ? null : p._id); }}
                                className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
                                title="Actions"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <circle cx="12" cy="6" r="2" />
                                  <circle cx="12" cy="12" r="2" />
                                  <circle cx="12" cy="18" r="2" />
                                </svg>
                              </button>
                              {openDropdown === p._id && (
                                <>
                                  <div 
                                    className="fixed inset-0 z-10"
                                    onClick={(e) => { e.stopPropagation(); setOpenDropdown(null); }}
                                  />
                                  <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl border border-gray-100 shadow-xl z-20 py-2">
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); setManagingVariants(p); setOpenDropdown(null); }}
                                      className="w-full px-4 py-2 text-left text-sm flex items-center gap-3 hover:bg-gray-50 transition-all text-indigo-600"
                                    >
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                                      Manage Variants
                                    </button>
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); openEdit(p); setOpenDropdown(null); }}
                                      className="w-full px-4 py-2 text-left text-sm flex items-center gap-3 hover:bg-gray-50 transition-all text-blue-600"
                                    >
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                                      Edit Product
                                    </button>
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); reduceStock(p._id); setOpenDropdown(null); }}
                                      className="w-full px-4 py-2 text-left text-sm flex items-center gap-3 hover:bg-gray-50 transition-all text-amber-600"
                                    >
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 12H4" /></svg>
                                      Reduce Stock
                                    </button>
                                    <div className="border-t border-gray-100 my-1" />
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); remove(p); setOpenDropdown(null); }}
                                      className="w-full px-4 py-2 text-left text-sm flex items-center gap-3 hover:bg-red-50 transition-all text-red-600"
                                    >
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                      Delete Product
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-between items-center px-6 py-4 border-t border-gray-50 bg-gray-50/30">
                <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                  Page {page} of {Math.max(1, Math.ceil(total / limit))}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => load(Math.max(1, page - 1))} className="p-2 border border-gray-200 rounded-xl bg-white hover:bg-gray-50 disabled:opacity-30 transition-all shadow-sm" disabled={page === 1}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" /></svg>
                  </button>
                  <button onClick={() => load(page + 1)} className="p-2 border border-gray-200 rounded-xl bg-white hover:bg-gray-50 disabled:opacity-30 transition-all shadow-sm" disabled={page * limit >= total}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Creation Section â€” only when opened from header */}
          {showAddProduct && (
          <div className="flex flex-col bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden ring-1 ring-indigo-100/80 animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="p-5 sm:p-6 border-b border-gray-50 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Add New Product</h3>
                <p className="text-[10px] text-blue-600 font-bold uppercase tracking-widest mt-0.5">Catalogue wizard</p>
              </div>
              <div className="flex items-start gap-3 flex-1 justify-end min-w-0">
                <p className="text-[11px] text-gray-500 max-w-xl text-right max-md:text-left max-md:w-full">Variants and per-option SKUs: use <span className="font-bold text-indigo-600">Manage Variants</span> on the row after save.</p>
                <button type="button" onClick={() => setShowAddProduct(false)} className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 shrink-0" title="Close">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            </div>
            
            <form onSubmit={create} className="p-5 sm:p-6 space-y-5 overflow-y-auto max-h-[70vh] custom-scrollbar">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  <div className="space-y-4 sm:col-span-2 xl:col-span-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Product Name</label>
                      <input className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="e.g. iPhone 16" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Price (â‚¹)</label>
                        <input className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="999" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">MRP (â‚¹)</label>
                        <input className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="1299" value={form.mrp} onChange={e => setForm({ ...form, mrp: e.target.value })} />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Category</label>
                        <select className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none appearance-none" value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value, subCategoryId: '' })} required>
                          <option value="">Select Category...</option>
                          {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Subcategory</label>
                        <select className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none appearance-none" value={form.subCategoryId} onChange={e => setForm({ ...form, subCategoryId: e.target.value })}>
                          <option value="">Select Subcategory...</option>
                          {subcategories.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Store</label>
                        <select className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none appearance-none" value={form.store} onChange={e => setForm({ ...form, store: e.target.value, section: '' })}>
                          <option value="">Select store</option>
                          {stores.map(s => <option key={s._id} value={s.name}>{s.name}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Section</label>
                        <select className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none appearance-none" value={form.section} onChange={e => setForm({ ...form, section: e.target.value })}>
                          <option value="">Select section</option>
                          {(stores.find(s => s.name === form.store)?.sections || []).map(sec => <option key={sec} value={sec}>{sec}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">GST %</label>
                        <input className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="12" value={form.gst} onChange={e => setForm({ ...form, gst: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Weight (g)</label>
                        <input className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="e.g. 500" value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Length (cm)</label>
                        <input className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="e.g. 10" value={form.length} onChange={e => setForm({ ...form, length: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Width (cm)</label>
                        <input className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="e.g. 10" value={form.width} onChange={e => setForm({ ...form, width: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Height (cm)</label>
                        <input className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="e.g. 10" value={form.height} onChange={e => setForm({ ...form, height: e.target.value })} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">HSN Code</label>
                        <input className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="e.g. 8517" value={form.hsnCode} onChange={e => setForm({ ...form, hsnCode: e.target.value })} />
                      </div>
                    </div>
                    
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Inventory Stock</label>
                      <input className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none" placeholder="50" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} required />
                    </div>

                    <div className="flex items-center justify-between p-3 bg-gray-50/50 rounded-2xl border border-gray-100">
                      <div>
                        <div className="text-[10px] font-bold text-gray-500 uppercase ml-1">Variant Display</div>
                        <div className="text-[10px] text-gray-400 ml-1">{form.variantDisplayType === 'matrix' ? 'Bulk Matrix View' : 'Standard Selector'}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setForm(f => ({ ...f, variantDisplayType: f.variantDisplayType === 'matrix' ? 'selector' : 'matrix' }))}
                        className={`relative inline-flex h-8 w-16 items-center rounded-full transition-colors focus:outline-none ${form.variantDisplayType === 'matrix' ? 'bg-indigo-600' : 'bg-gray-200'}`}
                      >
                        <span
                          className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${form.variantDisplayType === 'matrix' ? 'translate-x-9' : 'translate-x-1'}`}
                        />
                        <span className="absolute left-2 text-[8px] font-bold text-white uppercase">{form.variantDisplayType === 'matrix' ? 'MTX' : ''}</span>
                        <span className="absolute right-2 text-[8px] font-bold text-gray-400 uppercase">{form.variantDisplayType === 'selector' ? 'SEL' : ''}</span>
                      </button>
                    </div>
                    
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="panel-label">Product Images</label>
                  <div className="panel-img-grid mb-2">
                    {(form.imageUrls || []).map((url, i) => (
                      <div key={i} className="panel-img-wrap">
                        <img src={url} alt="" className="panel-img-thumb" />
                        <button type="button" className="panel-img-remove" onClick={() => setForm(f => ({ ...f, imageUrls: f.imageUrls.filter((_, idx) => idx !== i) }))}>Ã—</button>
                      </div>
                    ))}
                  </div>
                  <ImageUpload multiple onUploaded={url => setForm(f => ({ ...f, imageUrls: [...(f.imageUrls || []), url] }))} />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Description</label>
                  <textarea className="w-full bg-gray-50 border-none rounded-2xl px-4 py-3 text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none min-h-[80px]" placeholder="Product details..." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Highlights</label>
                  <div className="flex gap-2">
                    <input className="flex-1 bg-gray-50 rounded-2xl px-4 py-3 text-sm font-bold" placeholder="Add a highlight and press Add" value={form.highlightInput} onChange={e=>setForm({...form, highlightInput: e.target.value})} />
                    <button type="button" onClick={()=>{ const h=(form.highlightInput||'').trim(); if(h){ setForm(f=>({ ...f, highlights:[...(f.highlights||[]), h], highlightInput:'' })) } }} className="px-4 py-3 rounded-2xl bg-gray-900 text-white text-sm font-bold">Add</button>
                  </div>
                  {(form.highlights||[]).length>0 && (
                    <div className="flex flex-wrap gap-2">
                      {form.highlights.map((h,i)=>(
                        <span key={i} className="px-3 py-1 rounded-xl bg-gray-50 border text-[11px] font-bold flex items-center gap-2">
                          {h}
                          <button type="button" className="text-red-600" onClick={()=>setForm(f=>({...f, highlights: f.highlights.filter((_,idx)=>idx!==i)}))}>âœ•</button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-gray-500 uppercase ml-1">Specifications</label>
                  <div className="flex flex-wrap gap-2">
                    <input className="flex-1 min-w-[120px] bg-gray-50 rounded-2xl px-4 py-3 text-sm font-bold" placeholder="Name (e.g. Material)" value={form.specKey} onChange={e=>setForm({...form, specKey: e.target.value})} />
                    <input className="flex-1 min-w-[120px] bg-gray-50 rounded-2xl px-4 py-3 text-sm font-bold" placeholder="Value (e.g. Cotton)" value={form.specValue} onChange={e=>setForm({...form, specValue: e.target.value})} />
                    <button type="button" onClick={()=>{ const k=(form.specKey||'').trim(); const v=(form.specValue||'').trim(); if(k&&v){ setForm(f=>({ ...f, specifications:[...(f.specifications||[]), {key:k, value:v}], specKey:'', specValue:'' })) } }} className="px-4 py-3 rounded-2xl bg-gray-900 text-white text-sm font-bold">Add</button>
                  </div>
                  {(form.specifications||[]).length>0 && (
                    <div className="flex flex-col gap-1.5">
                      {form.specifications.map((s,i)=>(
                        <div key={i} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gray-50 border text-[11px] font-bold">
                          <span><span className="text-gray-500">{s.key}:</span> {s.value}</span>
                          <button type="button" className="text-red-600" onClick={()=>setForm(f=>({...f, specifications: f.specifications.filter((_,idx)=>idx!==i)}))}>âœ•</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <button className="w-full bg-gray-900 text-white py-4 rounded-2xl text-sm font-black shadow-lg hover:bg-gray-800 transition-all transform hover:-translate-y-0.5 active:scale-95 uppercase tracking-widest">ADD TO INVENTORY</button>
              </form>
            </div>
          )}
        </div>

      {editing && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 sm:p-8 backdrop-blur-md animate-in fade-in duration-300 overflow-y-auto">
          <form
            onSubmit={saveEdit}
            className="bg-white border border-gray-100 rounded-[2rem] p-6 md:p-10 w-full max-w-4xl shadow-2xl space-y-8 animate-in zoom-in-95 duration-300 my-auto relative"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-6">
              <div>
                <h3 className="text-2xl font-black text-gray-900 tracking-tight">Edit Product</h3>
                <p className="text-[10px] text-blue-600 font-black uppercase tracking-[0.2em]">Inventory Management</p>
              </div>
              <button type="button" onClick={() => setEditing(null)} className="p-3 hover:bg-gray-100 rounded-2xl transition-all text-gray-400 hover:text-gray-900">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-6 max-h-[60vh] overflow-y-auto pr-4 custom-scrollbar">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Product Name</label>
                <input className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none" placeholder="Name" value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Price (â‚¹)</label>
                <input className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none" placeholder="Price" value={editing.price} onChange={e => setEditing({ ...editing, price: e.target.value })} required />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">MRP (â‚¹)</label>
                <input className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none" placeholder="1099" value={editing.mrp || ''} onChange={e => setEditing({ ...editing, mrp: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Brand (Optional)</label>
                <select className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none appearance-none" value={editing.brandId || ''} onChange={e => setEditing({ ...editing, brandId: e.target.value })}>
                  <option value="">No Brand</option>
                  {brands.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Category</label>
                <select className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none appearance-none" value={editing.categoryId || ''} onChange={e => setEditing({ ...editing, categoryId: e.target.value, subCategoryId: '' })} required>
                  <option value="">Select category</option>
                  {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Subcategory</label>
                <select className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none appearance-none" value={editing.subCategoryId || ''} onChange={e => setEditing({ ...editing, subCategoryId: e.target.value })}>
                  <option value="">Select subcategory</option>
                  {subcategories.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Current Stock (Read Only)</label>
                <div className="w-full bg-gray-100 border-2 border-transparent rounded-2xl px-4 py-3 text-sm font-bold text-gray-500 cursor-not-allowed">
                  {editing.stock} Units
                </div>
                <p className="text-[9px] text-gray-400 ml-1">Manage stock via Inventory page or stock adjustment.</p>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Store</label>
                <select className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none appearance-none" value={editing.store || ''} onChange={e => setEditing({ ...editing, store: e.target.value, section: '' })}>
                  <option value="">Select store</option>
                  {stores.map(s => <option key={s._id} value={s.name}>{s.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Section</label>
                <select className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none appearance-none" value={editing.section || ''} onChange={e => setEditing({ ...editing, section: e.target.value })}>
                  <option value="">Select section</option>
                  {(stores.find(s => s.name === (editing.store||''))?.sections || []).map(sec => <option key={sec} value={sec}>{sec}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">GST %</label>
                <input className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none" placeholder="GST %" value={editing.gst} onChange={e => setEditing({ ...editing, gst: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Weight (grams)</label>
                <input className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none" placeholder="e.g. 500" value={editing.weight} onChange={e => setEditing({ ...editing, weight: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Length (cm)</label>
                <input className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none" placeholder="e.g. 10" value={editing.length} onChange={e => setEditing({ ...editing, length: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Width (cm)</label>
                <input className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none" placeholder="e.g. 10" value={editing.width} onChange={e => setEditing({ ...editing, width: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Height (cm)</label>
                <input className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none" placeholder="e.g. 10" value={editing.height} onChange={e => setEditing({ ...editing, height: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">HSN Code</label>
                <input className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none" placeholder="e.g. 8517" value={editing.hsnCode || ''} onChange={e => setEditing({ ...editing, hsnCode: e.target.value })} />
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50/50 rounded-2xl border border-gray-100 mt-1 md:col-span-3">
                <div>
                  <div className="text-[10px] font-bold text-gray-500 uppercase ml-1">Variant Display Style</div>
                  <div className="text-[10px] text-gray-400 ml-1">{editing.variantDisplayType === 'matrix' ? 'Bulk Matrix View (Grid)' : 'Standard Variant Selector (Dropdown)'}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(e => ({ ...e, variantDisplayType: e.variantDisplayType === 'matrix' ? 'selector' : 'matrix' }))}
                  className={`relative inline-flex h-8 w-16 items-center rounded-full transition-colors focus:outline-none ${editing.variantDisplayType === 'matrix' ? 'bg-indigo-600' : 'bg-gray-200'}`}
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${editing.variantDisplayType === 'matrix' ? 'translate-x-9' : 'translate-x-1'}`}
                  />
                  <span className="absolute left-2 text-[8px] font-bold text-white uppercase">{editing.variantDisplayType === 'matrix' ? 'MTX' : ''}</span>
                  <span className="absolute right-2 text-[8px] font-bold text-gray-400 uppercase">{editing.variantDisplayType === 'selector' ? 'SEL' : ''}</span>
                </button>
              </div>

              <div className="space-y-1 md:col-span-3">
                <p className="text-[11px] text-gray-500 bg-violet-50/80 border border-violet-100 rounded-xl px-3 py-2">Option SKUs and variant stock are managed in <span className="font-bold text-violet-700">Manage Variants</span>, not here.</p>
              </div>
              <div className="space-y-2 md:col-span-3">
                <label className="panel-label">Product Images</label>
                <div className="panel-img-grid mb-2">
                  {(editing.imageUrls || []).map((url, i) => (
                    <div key={i} className="panel-img-wrap">
                      <img src={url} alt="" className="panel-img-thumb" />
                      <button type="button" className="panel-img-remove" onClick={() => setEditing({ ...editing, imageUrls: editing.imageUrls.filter((_, idx) => idx !== i) })}>Ã—</button>
                    </div>
                  ))}
                </div>
                <ImageUpload multiple onUploaded={url => setEditing(f => ({ ...f, imageUrls: [...(f.imageUrls || []), url] }))} />
              </div>

              <div className="space-y-1 md:col-span-3">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Description</label>
                <textarea className="w-full bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-medium transition-all outline-none min-h-[120px]" placeholder="Detailed product specifications..." value={editing.description} onChange={e => setEditing({ ...editing, description: e.target.value })} />
              </div>

              <div className="space-y-4 md:col-span-3">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Highlights</label>
                <div className="flex gap-2">
                  <input className="flex-1 bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold transition-all outline-none" placeholder="Key feature..." value={editing.highlightInput || ''} onChange={e=>setEditing({...editing, highlightInput: e.target.value})} />
                  <button type="button" onClick={()=>{ const h=(editing.highlightInput||'').trim(); if(h){ setEditing(ed=>({ ...ed, highlights:[...(ed.highlights||[]), h], highlightInput:'' })) } }} className="px-6 py-3 rounded-2xl bg-gray-900 text-white text-sm font-black uppercase tracking-widest hover:bg-gray-800 transition-all">Add</button>
                </div>
                {(editing.highlights||[]).length>0 && (
                  <div className="flex flex-wrap gap-2">
                    {editing.highlights.map((h,i)=>(
                      <span key={i} className="px-4 py-2 rounded-2xl bg-white border-2 border-gray-50 text-[11px] font-bold text-gray-700 flex items-center gap-3 shadow-sm">
                        {h}
                        <button type="button" className="text-red-500 hover:scale-125 transition-transform" onClick={() => setEditing(ed => ({ ...ed, highlights: ed.highlights.filter((_,idx)=>idx!==i)}))}>âœ•</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4 md:col-span-3">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest ml-1">Specifications</label>
                <div className="flex flex-wrap gap-2">
                  <input className="flex-1 min-w-[120px] bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold outline-none" placeholder="Name" value={editing.specKey || ''} onChange={e=>setEditing({...editing, specKey: e.target.value})} />
                  <input className="flex-1 min-w-[120px] bg-gray-50 border-2 border-transparent focus:border-blue-500 rounded-2xl px-4 py-3 text-sm font-bold outline-none" placeholder="Value" value={editing.specValue || ''} onChange={e=>setEditing({...editing, specValue: e.target.value})} />
                  <button type="button" onClick={()=>{ const k=(editing.specKey||'').trim(); const v=(editing.specValue||'').trim(); if(k&&v){ setEditing(ed=>({ ...ed, specifications:[...(ed.specifications||[]), {key:k, value:v}], specKey:'', specValue:'' })) } }} className="px-6 py-3 rounded-2xl bg-gray-900 text-white text-sm font-black uppercase tracking-widest hover:bg-gray-800 transition-all">Add</button>
                </div>
                {(editing.specifications||[]).length>0 && (
                  <div className="flex flex-col gap-2">
                    {editing.specifications.map((s,i)=>(
                      <div key={i} className="flex items-center justify-between gap-2 px-4 py-2 rounded-2xl bg-gray-50 border border-gray-100 text-[11px] font-bold">
                        <span><span className="text-gray-500">{s.key}:</span> {s.value}</span>
                        <button type="button" className="text-red-500" onClick={() => setEditing(ed => ({ ...ed, specifications: ed.specifications.filter((_,idx)=>idx!==i)}))}>âœ•</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex gap-4 pt-6 border-t border-gray-100">
                <button type="button" onClick={() => setEditing(null)} className="flex-1 bg-gray-50 text-gray-500 py-4 rounded-3xl text-xs font-black hover:bg-gray-100 transition-all uppercase tracking-[0.2em] border-2 border-transparent">Cancel</button>
                <button className="flex-[2] bg-blue-600 text-white py-4 px-12 rounded-3xl text-xs font-black shadow-xl shadow-blue-200 hover:bg-blue-700 hover:-translate-y-1 active:scale-95 transition-all uppercase tracking-[0.2em]">Update Product</button>
              </div>
            </form>
          </div>
        )}

      {managingVariants && (
        <VariantManagerPanel
          product={managingVariants}
          apiPrefix="/api/products"
          onChanged={() => load(page)}
          onClose={() => setManagingVariants(null)}
        />
      )}

      <ConfirmModal
        open={!!toDelete}
        title="Delete Product?"
        message={`Are you sure you want to remove "${toDelete?.name}"? This action cannot be undone.`}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />

      {rejectModalProduct && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4" onClick={() => setRejectModalProduct(null)}>
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-black text-rose-700">Reject Product Listing</h3>
                <p className="text-xs text-gray-500 mt-0.5 truncate max-w-xs">{rejectModalProduct.name}</p>
              </div>
              <button type="button" onClick={() => setRejectModalProduct(null)} className="text-gray-400 hover:text-gray-700 font-bold text-lg">×</button>
            </div>
            <form onSubmit={submitRejectListing} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-gray-500 mb-1.5">Feedback / Reason</label>
                <textarea
                  rows="3"
                  required
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                  placeholder="Specify what needs to be updated (e.g. image clarity, description, pricing)..."
                  className="w-full rounded-xl border border-gray-200 p-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setRejectModalProduct(null)} className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 text-gray-700 hover:bg-gray-200">Cancel</button>
                <button type="submit" disabled={reviewingId === rejectModalProduct._id} className="px-5 py-2 rounded-xl text-xs font-black uppercase bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50">
                  {reviewingId === rejectModalProduct._id ? 'Saving…' : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 sm:p-8 backdrop-blur-md animate-in fade-in duration-300 overflow-y-auto">
          <div className="bg-white border border-gray-100 rounded-[2rem] p-6 md:p-10 w-full max-w-4xl shadow-2xl space-y-8 animate-in zoom-in-95 duration-300 my-auto relative">
            <div className="flex items-center justify-between border-b border-gray-100 pb-6">
              <div>
                <h3 className="text-2xl font-black text-gray-900 tracking-tight">{viewing.name}</h3>
                <p className="text-[10px] text-blue-600 font-black uppercase tracking-[0.2em]">Product Details</p>
              </div>
              <div className="flex items-center gap-3">
                {(viewing.approvalStatus === 'PENDING' || viewing.approvalStatus === 'REJECTED' || viewing.isVerified === false) && (
                  <button
                    type="button"
                    disabled={reviewingId === viewing._id}
                    onClick={() => approveListing(viewing)}
                    className="px-5 py-2 bg-emerald-600 text-white text-[10px] font-black uppercase rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 disabled:opacity-50"
                  >Approve Listing</button>
                )}
                {viewing.approvalStatus !== 'REJECTED' && (
                  <button
                    type="button"
                    disabled={reviewingId === viewing._id}
                    onClick={() => { setRejectModalProduct(viewing); setRejectReason(viewing.rejectionReason || ''); }}
                    className="px-5 py-2 bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black uppercase rounded-xl hover:bg-rose-100 transition-all disabled:opacity-50"
                  >Reject</button>
                )}
                <button 
                  onClick={() => { const p = viewing; setViewing(null); openEdit(p); }} 
                  className="px-6 py-2 bg-blue-600 text-white text-[10px] font-black uppercase rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100"
                >Edit</button>
                <button type="button" onClick={() => setViewing(null)} className="p-3 hover:bg-gray-100 rounded-2xl transition-all text-gray-400 hover:text-gray-900">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 max-h-[70vh] overflow-y-auto pr-4 custom-scrollbar">
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 p-4 rounded-2xl">
                    <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Price</div>
                    <div className="text-xl font-black text-gray-900">â‚¹{viewing.price?.toLocaleString()}</div>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-2xl">
                    <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">MRP</div>
                    <div className="text-xl font-black text-gray-400 line-through">â‚¹{viewing.mrp?.toLocaleString()}</div>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-2xl">
                    <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Current Stock</div>
                    <div className={`text-xl font-black ${viewing.stock <= 5 ? 'text-red-600' : 'text-emerald-600'}`}>{viewing.stock} Units</div>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-2xl">
                    <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">HSN Code</div>
                    <div className="text-xl font-black text-gray-900">{viewing.hsnCode || 'N/A'}</div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Description</h4>
                  <p className="text-sm text-gray-600 leading-relaxed bg-gray-50/50 p-4 rounded-2xl border border-gray-100 italic">{viewing.description || 'No description provided.'}</p>
                </div>

                {viewing.highlights?.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Highlights</h4>
                    <div className="flex flex-wrap gap-2">
                      {viewing.highlights.map((h, i) => (
                        <span key={i} className="px-3 py-1.5 bg-blue-50 text-blue-700 text-[10px] font-bold rounded-lg border border-blue-100">{h}</span>
                      ))}
                    </div>
                  </div>
                )}

                {viewing.specifications?.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Specifications</h4>
                    <div className="rounded-2xl border border-gray-100 divide-y divide-gray-100 overflow-hidden">
                      {viewing.specifications.map((s, i) => (
                        <div key={i} className="flex justify-between gap-4 px-4 py-2.5 bg-gray-50/50 text-[12px]">
                          <span className="font-bold text-gray-500">{s.key}</span>
                          <span className="font-bold text-gray-900 text-right">{s.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-6">
                <div className="space-y-3">
                  <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Product Images</h4>
                  <div className="grid grid-cols-3 gap-3">
                    {viewing.images?.map((img, i) => (
                      <div key={i} className="aspect-square bg-gray-50 border border-gray-100 rounded-2xl overflow-hidden cursor-zoom-in" onClick={() => setPreview(img.url)}>
                        <img src={img.url} className="w-full h-full object-contain p-2" alt="" />
                      </div>
                    ))}
                  </div>
                </div>

                {viewing.variants?.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Active Variants</h4>
                    <div className="space-y-2">
                      {viewing.variants.map((v, i) => (
                        <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-1">
                              <div className="flex flex-wrap gap-1.5">
                                {Object.entries(v.attributes instanceof Map ? Object.fromEntries(v.attributes) : (v.attributes || {})).map(([k, val]) => (
                                  <span key={k} className="px-2 py-0.5 bg-white text-gray-700 text-[9px] font-black rounded border border-gray-200 uppercase">
                                    {val}
                                  </span>
                                ))}
                              </div>
                              <div className="h-3 w-[1px] bg-gray-200" />
                              <div className="text-[11px] font-black text-gray-900">â‚¹{v.price.toLocaleString()}</div>
                            </div>
                            <div className="text-[9px] font-bold text-gray-400 uppercase tracking-widest flex items-center gap-2">
                              <span className={v.stock <= 0 ? 'text-red-500' : 'text-emerald-600'}>{v.stock} in stock</span>
                              {v.sku && (
                                <>
                                  <span className="w-1 h-1 rounded-full bg-gray-300" />
                                  <span className="font-mono lowercase text-[8px] tracking-normal">{v.sku}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {preview && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-6" onClick={() => setPreview('')}>
          <div className="max-w-2xl w-full">
            <img src={preview} alt="Preview" className="w-full h-auto max-h-[80vh] rounded-3xl shadow-2xl object-contain" />
          </div>
        </div>
      )}
      </div>
    </>
  )
}
