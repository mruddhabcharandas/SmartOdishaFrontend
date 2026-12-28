import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'
import { useToast } from '../../components/Toast'
import ConfirmModal from '../../components/ConfirmModal'
import ImageUpload from '../../components/ImageUpload'
import LoadingSpinner from '../../components/LoadingSpinner'

let specSeq = 1
const makeSpecRow = (key = '', value = '') => ({
  _uid: `spec_${Date.now()}_${specSeq++}`,
  key,
  value
})

const toSpecRows = (specs) => {
  if (Array.isArray(specs)) {
    return specs.map(s => makeSpecRow(s?.key || '', s?.value || ''))
  }
  if (specs && typeof specs === 'object') {
    return Object.entries(specs).map(([k, v]) => makeSpecRow(k, v == null ? '' : String(v)))
  }
  return []
}

const serializeSpecRows = (specs) => {
  if (Array.isArray(specs)) {
    return specs
      .map(s => ({ key: String(s?.key || '').trim(), value: String(s?.value || '').trim() }))
      .filter(s => s.key)
  }
  if (specs && typeof specs === 'object') {
    return Object.entries(specs)
      .map(([key, value]) => ({ key: key.trim(), value: String(value || '').trim() }))
      .filter(s => s.key)
  }
  return []
}

const emptyForm = {
  name: '',
  price: '',
  mrp: '',
  brandId: '',
  categoryId: '',
  subCategoryId: '',
  stock: '',
  weight: '',
  length: '',
  width: '',
  height: '',
  gst: '',
  hsnCode: '',
  imageUrls: [],
  description: '',
  highlights: [],
  specifications: [],
  section: '',
  variantDisplayType: 'selector'
}

const INPUT_CLS =
  'w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none transition-all'
const LABEL_CLS = 'block text-[11px] font-black uppercase tracking-wider text-slate-600 mb-1.5'

function ImageGallery({ urls, onChange }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2.5">
        {urls.map((url, i) => (
          <div key={`${url}_${i}`} className="group relative rounded-xl overflow-hidden border border-slate-200 shadow-xs">
            <img src={url} alt="" className="h-20 w-20 object-cover bg-slate-50" />
            <button
              type="button"
              onClick={() => onChange(urls.filter((_, idx) => idx !== i))}
              className="absolute -top-1 -right-1 w-5 h-5 bg-rose-600 text-white rounded-full text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center shadow-xs"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <ImageUpload multiple onUploaded={(url) => onChange([...(urls || []), url])} />
    </div>
  )
}

function ProductFormFields({ data, setData, isEdit, brands, categories, subcategories, sections }) {
  const specRows = Array.isArray(data.specifications) ? data.specifications : toSpecRows(data.specifications)

  const addHighlight = () => {
    setData(prev => ({ ...prev, highlights: [...(prev.highlights || []), ''] }))
  }
  const removeHighlight = (index) => {
    setData(prev => ({ ...prev, highlights: (prev.highlights || []).filter((_, i) => i !== index) }))
  }
  const updateHighlight = (index, value) => {
    setData(prev => {
      const next = [...(prev.highlights || [])]
      next[index] = value
      return { ...prev, highlights: next }
    })
  }

  const addSpec = () => {
    setData(prev => {
      const current = Array.isArray(prev.specifications) ? prev.specifications : toSpecRows(prev.specifications)
      return { ...prev, specifications: [...current, makeSpecRow('', '')] }
    })
  }
  const removeSpec = (uid) => {
    setData(prev => {
      const current = Array.isArray(prev.specifications) ? prev.specifications : toSpecRows(prev.specifications)
      return { ...prev, specifications: current.filter(s => s._uid !== uid) }
    })
  }
  const updateSpecField = (uid, field, val) => {
    setData(prev => {
      const current = Array.isArray(prev.specifications) ? prev.specifications : toSpecRows(prev.specifications)
      return {
        ...prev,
        specifications: current.map(s => (s._uid === uid ? { ...s, [field]: val } : s))
      }
    })
  }

  return (
    <div className="space-y-6">
      {/* Basic Info */}
      <div className="space-y-4">
        <div className="text-xs font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5 pb-2 border-b border-slate-100">
          <span>🏷️</span> Basic Information
        </div>
        <div>
          <label className={LABEL_CLS}>Product Title / Name *</label>
          <input
            className={INPUT_CLS}
            placeholder="e.g. Handmade Sambalpuri Cotton Saree"
            value={data.name || ''}
            onChange={e => {
              const val = e.target.value
              setData(prev => ({ ...prev, name: val }))
            }}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={LABEL_CLS}>Brand</label>
            <select
              className={INPUT_CLS}
              value={data.brandId || ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, brandId: val }))
              }}
            >
              <option value="">No Brand</option>
              {brands.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Category *</label>
            <select
              className={INPUT_CLS}
              value={data.categoryId || ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, categoryId: val, subCategoryId: '' }))
              }}
              required
            >
              <option value="">Select Category</option>
              {categories.map(c => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className={LABEL_CLS}>Subcategory</label>
            <select
              className={INPUT_CLS}
              value={data.subCategoryId || ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, subCategoryId: val }))
              }}
            >
              <option value="">Optional</option>
              {subcategories.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </div>
        </div>

        <div className={`grid grid-cols-1 ${(sections?.length > 0 || data.section) ? 'sm:grid-cols-2' : ''} gap-3`}>
          {(sections?.length > 0 || data.section) && (
            <div>
              <label className={LABEL_CLS}>Store Section</label>
              <select
                className={INPUT_CLS}
                value={data.section || ''}
                onChange={e => {
                  const val = e.target.value
                  setData(prev => ({ ...prev, section: val }))
                }}
              >
                <option value="">Default Section</option>
                {(sections || []).map(sec => <option key={sec} value={sec}>{sec}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className={LABEL_CLS}>Variant Display Style</label>
            <select
              className={INPUT_CLS}
              value={data.variantDisplayType || 'selector'}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, variantDisplayType: val }))
              }}
            >
              <option value="selector">Standard Variant Selector (Recommended)</option>
              <option value="matrix">Bulk Matrix View</option>
            </select>
          </div>
        </div>
      </div>

      {/* Pricing & Stock */}
      <div className="space-y-4">
        <div className="text-xs font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5 pb-2 border-b border-slate-100">
          <span>💰</span> Pricing & Inventory
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={LABEL_CLS}>Selling Price (₹) *</label>
            <input
              type="number"
              className={INPUT_CLS}
              placeholder="e.g. 1499"
              value={data.price ?? ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, price: val }))
              }}
              required
            />
            <p className="text-[10px] text-slate-400 mt-1">Amount you will receive per unit</p>
          </div>
          <div>
            <label className={LABEL_CLS}>MRP (₹)</label>
            <input
              type="number"
              className={INPUT_CLS}
              placeholder="e.g. 2499"
              value={data.mrp ?? ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, mrp: val }))
              }}
            />
            <p className="text-[10px] text-slate-400 mt-1">Printed Retail Price</p>
          </div>
          {!isEdit ? (
            <div>
              <label className={LABEL_CLS}>Initial Stock Units *</label>
              <input
                type="number"
                className={INPUT_CLS}
                placeholder="e.g. 50"
                value={data.stock ?? ''}
                onChange={e => {
                  const val = e.target.value
                  setData(prev => ({ ...prev, stock: val }))
                }}
                required
              />
            </div>
          ) : (
            <div>
              <label className={LABEL_CLS}>Current Stock</label>
              <div className="px-3.5 py-2.5 bg-slate-100 rounded-xl text-xs font-bold text-slate-700">
                {data.stock ?? 0} units
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLS}>GST %</label>
            <input
              type="number"
              className={INPUT_CLS}
              placeholder="e.g. 5 or 18"
              value={data.gst ?? ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, gst: val }))
              }}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>HSN Code</label>
            <input
              className={INPUT_CLS}
              placeholder="e.g. 5208"
              value={data.hsnCode || ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, hsnCode: val }))
              }}
            />
          </div>
        </div>
      </div>

      {/* Shipping & Dimensions */}
      <div className="space-y-4">
        <div className="text-xs font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5 pb-2 border-b border-slate-100">
          <span>📦</span> Dimensions & Shipping Weight
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className={LABEL_CLS}>Weight (g)</label>
            <input
              type="number"
              className={INPUT_CLS}
              placeholder="500"
              value={data.weight ?? ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, weight: val }))
              }}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Length (cm)</label>
            <input
              type="number"
              className={INPUT_CLS}
              placeholder="25"
              value={data.length ?? ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, length: val }))
              }}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Width (cm)</label>
            <input
              type="number"
              className={INPUT_CLS}
              placeholder="15"
              value={data.width ?? ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, width: val }))
              }}
            />
          </div>
          <div>
            <label className={LABEL_CLS}>Height (cm)</label>
            <input
              type="number"
              className={INPUT_CLS}
              placeholder="10"
              value={data.height ?? ''}
              onChange={e => {
                const val = e.target.value
                setData(prev => ({ ...prev, height: val }))
              }}
            />
          </div>
        </div>
      </div>

      {/* Images */}
      <div className="space-y-3">
        <div className="text-xs font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5 pb-2 border-b border-slate-100">
          <span>📸</span> Product Images
        </div>
        <ImageGallery
          urls={data.imageUrls || []}
          onChange={urls => setData(prev => ({ ...prev, imageUrls: urls }))}
        />
      </div>

      {/* Highlights */}
      <div className="space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <span className="text-xs font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
            <span>✨</span> Key Highlights
          </span>
          <button type="button" onClick={addHighlight} className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
            + Add Bullet
          </button>
        </div>
        <div className="space-y-2">
          {(data.highlights || []).map((h, i) => (
            <div key={`hl_${i}`} className="flex gap-2">
              <input
                className={INPUT_CLS}
                value={h}
                onChange={(e) => updateHighlight(i, e.target.value)}
                placeholder="e.g. 100% Organic Handwoven Cotton"
              />
              <button type="button" onClick={() => removeHighlight(i)} className="px-3 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold text-xs">
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Specifications */}
      <div className="space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <span className="text-xs font-black uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
            <span>⚙️</span> Technical Specifications
          </span>
          <button type="button" onClick={addSpec} className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
            + Add Specification
          </button>
        </div>
        <div className="space-y-2">
          {specRows.map((spec) => (
            <div key={spec._uid} className="flex gap-2">
              <input
                className={`${INPUT_CLS} w-1/3`}
                value={spec.key}
                onChange={(e) => updateSpecField(spec._uid, 'key', e.target.value)}
                placeholder="e.g. Material"
              />
              <input
                className={`${INPUT_CLS} flex-1`}
                value={spec.value}
                onChange={(e) => updateSpecField(spec._uid, 'value', e.target.value)}
                placeholder="e.g. Cotton"
              />
              <button type="button" onClick={() => removeSpec(spec._uid)} className="px-3 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold text-xs">
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <label className={LABEL_CLS}>Detailed Description</label>
        <textarea
          className={`${INPUT_CLS} min-h-[110px] leading-relaxed`}
          placeholder="Write a clear, compelling description of the item..."
          value={data.description || ''}
          onChange={e => {
            const val = e.target.value
            setData(prev => ({ ...prev, description: val }))
          }}
        />
      </div>
    </div>
  )
}

export default function BusinessProductsPage() {
  const { notify } = useToast()
  const addBackdropDownRef = useRef(false)
  const editBackdropDownRef = useRef(false)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [showAdd, setShowAdd] = useState(false)
  const [brands, setBrands] = useState([])
  const [categories, setCategories] = useState([])
  const [subcategories, setSubcategories] = useState([])
  const [sections, setSections] = useState([])

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/api/stores/products')
      setItems(data || [])
    } catch {
      notify('Failed to load products', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])
  useEffect(() => {
    api.get('/api/brands', { params: { active: true } }).then(({ data }) => setBrands(data || [])).catch(() => {})
    api.get('/api/stores/profile').then(({ data }) => setSections(data?.sections || [])).catch(() => {})
  }, [])

  useEffect(() => {
    const brandId = editing ? editing.brandId : form.brandId
    const params = { active: true }
    if (brandId) params.brand = brandId
    api.get('/api/categories', { params }).then(({ data }) => setCategories(data || [])).catch(() => {})
  }, [form.brandId, editing?.brandId])

  useEffect(() => {
    const categoryId = editing ? editing.categoryId : form.categoryId
    if (categoryId) {
      api.get('/api/subcategories', { params: { category: categoryId, active: true } })
        .then(({ data }) => setSubcategories(data || []))
        .catch(() => {})
    } else {
      setSubcategories([])
    }
  }, [form.categoryId, editing?.categoryId])

  const [stockFilter, setStockFilter] = useState('ALL') // 'ALL', 'IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK', 'UNDER_REVIEW', 'NEEDS_REVISION'

  const filtered = items.filter(p => {
    const matchesQuery = p.name?.toLowerCase().includes(q.toLowerCase()) ||
      p.sku?.toLowerCase().includes(q.toLowerCase())
    if (!matchesQuery) return false

    const stock = p.variants?.length ? p.variants.reduce((s, v) => s + (v.stock || 0), 0) : (p.stock || 0)
    if (stockFilter === 'IN_STOCK') return stock > 10
    if (stockFilter === 'LOW_STOCK') return stock > 0 && stock <= 10
    if (stockFilter === 'OUT_OF_STOCK') return stock <= 0
    if (stockFilter === 'UNDER_REVIEW') return p.approvalStatus === 'PENDING' || (p.isVerified === false && p.approvalStatus !== 'REJECTED')
    if (stockFilter === 'NEEDS_REVISION') return p.approvalStatus === 'REJECTED'
    return true
  })

  // KPI stats
  const totalCount = items.length
  const outOfStockCount = items.filter(p => {
    const s = p.variants?.length ? p.variants.reduce((acc, v) => acc + (v.stock || 0), 0) : (p.stock || 0)
    return s <= 0
  }).length
  const lowStockCount = items.filter(p => {
    const s = p.variants?.length ? p.variants.reduce((acc, v) => acc + (v.stock || 0), 0) : (p.stock || 0)
    return s > 0 && s <= 10
  }).length
  const inStockCount = items.filter(p => {
    const s = p.variants?.length ? p.variants.reduce((acc, v) => acc + (v.stock || 0), 0) : (p.stock || 0)
    return s > 10
  }).length

  const create = async (e) => {
    e.preventDefault()
    try {
      await api.post('/api/stores/products', {
        name: form.name,
        price: Number(form.price),
        mrp: form.mrp ? Number(form.mrp) : undefined,
        brandId: form.brandId || undefined,
        categoryId: form.categoryId,
        subCategoryId: form.subCategoryId || undefined,
        stock: Number(form.stock),
        weight: Number(form.weight || 0),
        length: Number(form.length || 0),
        width: Number(form.width || 0),
        height: Number(form.height || 0),
        gst: Number(form.gst || 0),
        hsnCode: form.hsnCode || '',
        images: form.imageUrls,
        description: form.description,
        highlights: (form.highlights || []).map(h => String(h || '').trim()).filter(Boolean),
        specifications: serializeSpecRows(form.specifications),
        section: form.section || '',
        variantDisplayType: form.variantDisplayType,
        variants: []
      })
      setForm(emptyForm)
      setShowAdd(false)
      load()
      notify('Product submitted for catalog review. It will go live once verified.', 'success')
    } catch (err) {
      notify(err.response?.data?.message || err.response?.data?.error || 'Failed to add product', 'error')
    }
  }

  const openEdit = (p) => {
    setEditing({
      ...p,
      brandId: p.brand?._id || p.brand || '',
      categoryId: p.category?._id || p.category || '',
      subCategoryId: p.subCategory?._id || p.subCategory || '',
      imageUrls: (p.images || []).map(i => i.url || i),
      weight: p.weight ?? '',
      length: p.length ?? '',
      width: p.width ?? '',
      height: p.height ?? '',
      gst: p.gst ?? '',
      mrp: p.mrp ?? '',
      hsnCode: p.hsnCode || '',
      highlights: p.highlights || [],
      specifications: toSpecRows(p.specifications),
      variantDisplayType: p.variantDisplayType || 'selector'
    })
  }

  const saveEdit = async (e) => {
    e.preventDefault()
    try {
      await api.put(`/api/stores/products/${editing._id}`, {
        name: editing.name,
        description: editing.description,
        price: Number(editing.price),
        mrp: editing.mrp ? Number(editing.mrp) : undefined,
        brandId: editing.brandId || undefined,
        categoryId: editing.categoryId,
        subCategoryId: editing.subCategoryId || undefined,
        weight: Number(editing.weight || 0),
        length: Number(editing.length || 0),
        width: Number(editing.width || 0),
        height: Number(editing.height || 0),
        hsnCode: editing.hsnCode || '',
        gst: Number(editing.gst || 0),
        images: editing.imageUrls,
        highlights: (editing.highlights || []).map(h => String(h || '').trim()).filter(Boolean),
        specifications: serializeSpecRows(editing.specifications),
        section: editing.section || '',
        variantDisplayType: editing.variantDisplayType || 'selector'
      })
      setEditing(null)
      load()
      notify('Product updated successfully', 'success')
    } catch (err) {
      notify(err.response?.data?.message || err.response?.data?.error || 'Update failed', 'error')
    }
  }

  const confirmDelete = async (password) => {
    if (!toDelete) return
    try {
      await api.delete(`/api/stores/products/${toDelete._id}`, {
        headers: { 'X-Action-Password': password },
        data: { password }
      })
      setToDelete(null)
      load()
      notify('Product deleted successfully', 'success')
    } catch (err) {
      notify(err.response?.data?.error || 'Delete failed', 'error')
      throw err
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-20">
        <LoadingSpinner text="Loading your catalogue..." />
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-12 font-sans text-slate-800">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-100 mb-2">
            <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse"></span>
            Inventory & Catalogue
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Products Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage your store's listings, prices, images, and product variants.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-black text-xs uppercase tracking-wider shadow-sm hover:shadow-md transition-all self-start md:self-auto"
        >
          <span className="text-base leading-none">+</span> Add New Product
        </button>
      </div>

      {/* KPI Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">Total Products</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{totalCount}</div>
        </div>
        <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-600">In Stock</div>
          <div className="text-2xl font-black text-emerald-700 mt-1">{inStockCount}</div>
        </div>
        <div className="bg-white border border-amber-100 rounded-2xl p-4 shadow-xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-amber-600">Low Stock (≤10)</div>
          <div className="text-2xl font-black text-amber-700 mt-1">{lowStockCount}</div>
        </div>
        <div className="bg-white border border-rose-100 rounded-2xl p-4 shadow-xs">
          <div className="text-[10px] font-black uppercase tracking-wider text-rose-600">Out of Stock</div>
          <div className="text-2xl font-black text-rose-700 mt-1">{outOfStockCount}</div>
        </div>
      </div>

      {/* Controls & Filter Bar */}
      <div className="bg-white border border-slate-200/90 rounded-3xl p-5 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search by product name or SKU..."
            className="w-full pl-9 pr-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 bg-slate-50/50 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          >
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          {q && (
            <button onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-bold">
              ✕
            </button>
          )}
        </div>

        {/* Stock & Review Filter Pills */}
        <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60 overflow-x-auto">
          {[
            { id: 'ALL', label: 'All Listings' },
            { id: 'UNDER_REVIEW', label: 'Under Review' },
            { id: 'NEEDS_REVISION', label: 'Needs Revision' },
            { id: 'IN_STOCK', label: 'In Stock' },
            { id: 'LOW_STOCK', label: 'Low Stock' },
            { id: 'OUT_OF_STOCK', label: 'Out of Stock' }
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setStockFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-black rounded-lg transition-all whitespace-nowrap ${
                stockFilter === f.id
                  ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/60'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Products Table */}
      <div className="hidden sm:block bg-white border border-slate-200/90 rounded-3xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-100 text-[11px] font-black uppercase text-slate-500 tracking-wider">
                <th className="px-6 py-4">Product</th>
                <th className="px-6 py-4">Pricing</th>
                <th className="px-6 py-4 text-center">Stock Level</th>
                <th className="px-6 py-4 text-center">Weight</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(p => {
                const stock = p.variants?.length ? p.variants.reduce((s, v) => s + (v.stock || 0), 0) : (p.stock || 0)
                const thumb = p.images?.[0]?.url || p.images?.[0]
                const mrp = Number(p.mrp || 0)
                const price = Number(p.price || 0)
                const hasDiscount = mrp > price

                return (
                  <tr key={p._id} className="hover:bg-indigo-50/15 transition-colors">
                    {/* Product Column */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200/70 overflow-hidden flex-shrink-0 flex items-center justify-center">
                          {thumb ? (
                            <img src={thumb} alt={p.name} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-xl">🛍️</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-extrabold text-slate-900 text-xs truncate max-w-xs">{p.name}</div>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            {p.category?.name && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                                {p.category.name}
                              </span>
                            )}
                            {(p.approvalStatus === 'PENDING' || (p.isVerified === false && p.approvalStatus !== 'REJECTED')) ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                ⏳ Under Review
                              </span>
                            ) : p.approvalStatus === 'REJECTED' ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-rose-50 text-rose-700 border border-rose-200" title={p.rejectionReason || ''}>
                                Needs Revision{p.rejectionReason ? `: ${p.rejectionReason}` : ''}
                              </span>
                            ) : (
                              <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Live in Store
                              </span>
                            )}
                            <Link
                              to={`/business/variants?productId=${p._id}`}
                              className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors inline-flex items-center gap-1"
                              title="Open in Variant Studio"
                            >
                              <span>⚡</span> {p.variants?.length ? `${p.variants.length} Variants` : '0 Variants'}
                            </Link>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Pricing */}
                    <td className="px-6 py-4">
                      <div className="font-black text-slate-900 text-sm">
                        ₹{price.toLocaleString('en-IN')}
                      </div>
                      {hasDiscount && (
                        <div className="text-[11px] text-slate-400 line-through">
                          ₹{mrp.toLocaleString('en-IN')}
                        </div>
                      )}
                    </td>

                    {/* Stock Level */}
                    <td className="px-6 py-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          stock <= 0
                            ? 'bg-rose-50 text-rose-700 border border-rose-200/70'
                            : stock <= 10
                            ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            stock <= 0 ? 'bg-rose-500' : stock <= 10 ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                        ></span>
                        {stock <= 0 ? 'Out of Stock' : `${stock} Units`}
                      </span>
                    </td>

                    {/* Weight */}
                    <td className="px-6 py-4 text-center text-slate-500 font-medium">
                      {p.weight ? `${p.weight}g` : '—'}
                    </td>

                    {/* Action buttons */}
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/business/variants?productId=${p._id}`}
                          className="px-2.5 py-1 text-xs font-bold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-100 transition-colors inline-flex items-center gap-1"
                          title="Manage Variants Studio"
                        >
                          <span>⚡</span> Variants
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="px-2.5 py-1 text-xs font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(p)}
                          className="px-2.5 py-1 text-xs font-bold rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-100 transition-colors"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-6 py-16 text-center text-slate-500">
                    <div className="text-3xl mb-2">📦</div>
                    <div className="font-black text-slate-700 text-sm">No products found</div>
                    <p className="text-xs text-slate-400 mt-1">Try modifying your search or filter criteria.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Products Card List */}
      <div className="sm:hidden space-y-3">
        {filtered.map(p => {
          const stock = p.variants?.length ? p.variants.reduce((s, v) => s + (v.stock || 0), 0) : (p.stock || 0)
          const thumb = p.images?.[0]?.url || p.images?.[0]
          const price = Number(p.price || 0)

          return (
            <div key={p._id} className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-3">
              <div className="flex gap-3 items-start">
                <div className="w-16 h-16 rounded-xl bg-slate-100 border border-slate-200/70 overflow-hidden flex-shrink-0 flex items-center justify-center">
                  {thumb ? (
                    <img src={thumb} alt={p.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-2xl">🛍️</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-extrabold text-slate-900 text-xs leading-snug">{p.name}</div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-black text-slate-900 text-sm">₹{price.toLocaleString('en-IN')}</span>
                    <span
                      className={`text-[9px] px-2 py-0.5 rounded-full font-black uppercase ${
                        stock <= 0
                          ? 'bg-rose-50 text-rose-700'
                          : stock <= 10
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {stock <= 0 ? 'Out of Stock' : `${stock} left`}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {(p.approvalStatus === 'PENDING' || (p.isVerified === false && p.approvalStatus !== 'REJECTED')) ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        ⏳ Under Review
                      </span>
                    ) : p.approvalStatus === 'REJECTED' ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        Needs Revision
                      </span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Live
                      </span>
                    )}
                    <Link
                      to={`/business/variants?productId=${p._id}`}
                      className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-indigo-50 text-indigo-700 inline-flex items-center gap-1"
                    >
                      <span>⚡</span> {p.variants?.length ? `${p.variants.length} Variants` : '0 Variants'}
                    </Link>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                <Link
                  to={`/business/variants?productId=${p._id}`}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 inline-flex items-center gap-1"
                >
                  <span>⚡</span> Variants
                </Link>
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-100 text-slate-700"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setToDelete(p)}
                  className="px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-50 text-rose-700 border border-rose-100"
                >
                  Delete
                </button>
              </div>
            </div>
          )
        })}

        {filtered.length === 0 && (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-12 text-center text-slate-500">
            <div className="text-3xl mb-2">📦</div>
            <div className="font-black text-slate-700 text-sm">No products found</div>
          </div>
        )}
      </div>

      {/* Add Product Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onMouseDown={(e) => { addBackdropDownRef.current = e.target === e.currentTarget }}
          onClick={(e) => {
            if (addBackdropDownRef.current && e.target === e.currentTarget) setShowAdd(false)
            addBackdropDownRef.current = false
          }}
        >
          <form
            onSubmit={create}
            className="bg-white rounded-3xl max-w-2xl w-full my-8 shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="font-black text-slate-900 text-base">Add New Product</h3>
                <p className="text-xs text-slate-500 mt-0.5">Fill in product details to list on marketplace</p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              <ProductFormFields
                data={form}
                setData={setForm}
                brands={brands}
                categories={categories}
                subcategories={subcategories}
                sections={sections}
              />
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-sm transition-all"
              >
                Create Product Listing
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Product Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onMouseDown={(e) => { editBackdropDownRef.current = e.target === e.currentTarget }}
          onClick={(e) => {
            if (editBackdropDownRef.current && e.target === e.currentTarget) setEditing(null)
            editBackdropDownRef.current = false
          }}
        >
          <form
            onSubmit={saveEdit}
            className="bg-white rounded-3xl max-w-2xl w-full my-8 shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <h3 className="font-black text-slate-900 text-base">Edit Product</h3>
                <p className="text-xs text-slate-500 mt-0.5">Update details for {editing.name}</p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/business/variants?productId=${editing._id}`}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-black uppercase tracking-wider border border-indigo-200/70 transition-colors"
                >
                  ⚡ Open Variant Studio
                </Link>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-sm transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              {editing.stock != null && (
                <div className="text-xs text-slate-600 bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3 flex items-center justify-between">
                  <span>Current Inventory Stock: <strong>{editing.stock} units</strong></span>
                  <span className="text-[10px] text-indigo-700 font-bold">Manage via Inventory Page</span>
                </div>
              )}
              <ProductFormFields
                data={editing}
                setData={setEditing}
                isEdit
                brands={brands}
                categories={categories}
                subcategories={subcategories}
                sections={sections}
              />
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-sm transition-all"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete */}
      <ConfirmModal
        open={!!toDelete}
        title="Delete Product Listing"
        message={`Are you sure you want to delete "${toDelete?.name}"? This action cannot be undone.`}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}

