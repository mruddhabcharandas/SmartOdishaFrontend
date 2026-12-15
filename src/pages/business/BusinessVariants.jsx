import React, { useState, useEffect, useMemo, useRef } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import api from '../../lib/api'
import { useToast } from '../../components/Toast'
import ConfirmModal from '../../components/ConfirmModal'
import LoadingSpinner from '../../components/LoadingSpinner'
import ImageUpload from '../../components/ImageUpload'
import {
  isColorAttributeName,
  parseColorValue,
  formatColorDisplayName,
  formatColorWithHex,
  PRESET_COLOR_SWATCHES
} from '../../shared/lib/colorUtils'

// Industry Preset Options with Popular Value Suggestions
const PRESET_OPTIONS = [
  {
    name: 'Color',
    icon: '🎨',
    suggestions: ['Black', 'White', 'Red', 'Blue', 'Navy Blue', 'Green', 'Yellow', 'Grey', 'Pink', 'Rose Gold', 'Maroon', 'Gold']
  },
  {
    name: 'Size',
    icon: '📏',
    suggestions: ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', 'Free Size']
  },
  {
    name: 'Shoe Size',
    icon: '👟',
    suggestions: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11', 'UK 12']
  },
  {
    name: 'Storage',
    icon: '💾',
    suggestions: ['32GB', '64GB', '128GB', '256GB', '512GB', '1TB']
  },
  {
    name: 'RAM',
    icon: '⚡',
    suggestions: ['4GB', '6GB', '8GB', '12GB', '16GB', '32GB']
  },
  {
    name: 'Material',
    icon: '🧱',
    suggestions: ['Cotton', 'Polyester', 'Leather', 'Denim', 'Silk', 'Linen', 'Wood', 'Metal', 'Glass']
  },
  {
    name: 'Finish',
    icon: '✨',
    suggestions: ['Matte', 'Glossy', 'Brushed Metal', 'Antique Gold', 'Rustic']
  },
  {
    name: 'Flavor',
    icon: '🍯',
    suggestions: ['Original', 'Masala', 'Chocolate', 'Vanilla', 'Mango', 'mint', 'Elaichi']
  },
  {
    name: 'Capacity',
    icon: '🧪',
    suggestions: ['100ml', '250ml', '500ml', '750ml', '1L', '2L', '5L']
  },
  {
    name: 'Pack Size',
    icon: '📦',
    suggestions: ['Pack of 1', 'Pack of 2', 'Pack of 3', 'Pack of 4', 'Pack of 5', 'Pack of 10']
  },
  {
    name: 'Weight / Qty',
    icon: '⚖️',
    suggestions: ['100g', '250g', '500g', '1kg', '2kg', '5kg', '10kg']
  },
  {
    name: 'Edition',
    icon: '🏷️',
    suggestions: ['Standard', 'Deluxe', 'Pro', 'Gift Box', 'Limited Edition']
  }
]

let attrRowSeq = 1
const makeAttrRow = (key = '', value = '') => ({
  _uid: `attr_${Date.now()}_${attrRowSeq++}`,
  key,
  value
})

const getAttrMap = (v) => {
  if (!v || !v.attributes) return {}
  if (v.attributes instanceof Map) return Object.fromEntries(v.attributes)
  if (typeof v.attributes === 'object') {
    if (typeof v.attributes.toObject === 'function') return v.attributes.toObject()
    return { ...v.attributes }
  }
  return {}
}

const attrsObjToRows = (attrsObj = {}, options = []) => {
  const entries = Object.entries(attrsObj || {})
  if (entries.length > 0) {
    return entries.map(([k, val]) => {
      const matchedOpt = options.find(o => o.name.toLowerCase() === k.toLowerCase())
      return makeAttrRow(matchedOpt ? matchedOpt.name : k, String(val ?? ''))
    })
  }
  if (options.length > 0) {
    return options.map(o => makeAttrRow(o.name, o.values?.[0] || ''))
  }
  return [makeAttrRow('Color', '')]
}

const rowsToAttrsObj = (rows = []) => {
  const result = {}
  rows.forEach(r => {
    const k = String(r?.key || '').trim()
    const val = String(r?.value || '').trim()
    if (k && val) {
      result[k] = val
    }
  })
  return result
}

const parseProductOptions = (prod) => {
  if (!prod) return []
  const rawAttrs = Array.isArray(prod.attributes) ? prod.attributes : []
  const optionsMap = new Map()

  rawAttrs.forEach(attrStr => {
    if (!attrStr || typeof attrStr !== 'string') return
    const colonIdx = attrStr.indexOf(':')
    if (colonIdx !== -1) {
      const name = attrStr.substring(0, colonIdx).trim()
      const vals = attrStr.substring(colonIdx + 1).split(',').map(s => s.trim()).filter(Boolean)
      if (name) {
        if (!optionsMap.has(name)) optionsMap.set(name, new Set())
        vals.forEach(v => optionsMap.get(name).add(v))
      }
    } else {
      const name = attrStr.trim()
      if (name && !optionsMap.has(name)) optionsMap.set(name, new Set())
    }
  })

  if (Array.isArray(prod.variants)) {
    prod.variants.forEach(v => {
      const vAttrs = getAttrMap(v)
      Object.entries(vAttrs).forEach(([k, val]) => {
        if (!k || val === undefined || val === null || val === '') return
        let matchedKey = null
        for (const optKey of optionsMap.keys()) {
          if (optKey.toLowerCase() === k.toLowerCase()) {
            matchedKey = optKey
            break
          }
        }
        const keyToUse = matchedKey || (k.charAt(0).toUpperCase() + k.slice(1))
        if (!optionsMap.has(keyToUse)) optionsMap.set(keyToUse, new Set())
        optionsMap.get(keyToUse).add(String(val).trim())
      })
    })
  }

  return Array.from(optionsMap.entries()).map(([name, valSet]) => ({
    name,
    values: Array.from(valSet)
  }))
}

const formatOptionsForSave = (optionsList) => {
  return optionsList
    .map(opt => {
      const cleanName = String(opt.name || '').trim()
      const cleanVals = (opt.values || []).map(v => String(v || '').trim()).filter(Boolean)
      return `${cleanName}:${cleanVals.join(',')}`
    })
    .filter(str => str.length > 1)
}

const buildCleanSku = (prefixStr, attrsObj) => {
  const prefix = String(prefixStr || 'PRD').trim().toUpperCase() || 'PRD'
  const valuesPart = Object.values(attrsObj || {})
    .map((val, idx) => {
      const cleanLabel = formatColorDisplayName(val) || String(val)
      const token = cleanLabel.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 10)
      return token || `OPT${idx + 1}`
    })
    .filter(Boolean)
    .join('-')
  return valuesPart ? `${prefix}-${valuesPart}` : `${prefix}-VAR`
}

/**
 * Top-level Attribute Badge (renders color swatch dot automatically for Color/Finish/Shade)
 */
function AttributeBadge({ attrKey, value }) {
  const isColor = isColorAttributeName(attrKey)
  const colorMeta = isColor ? parseColorValue(value) : null

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-100 border border-slate-200/80 text-[11px] font-bold text-slate-800">
      {isColor && colorMeta && (
        <span
          className="w-3 h-3 rounded-full border border-slate-300 shadow-2xs flex-shrink-0"
          style={{ background: colorMeta.cssBackground }}
          title={colorMeta.raw}
        />
      )}
      <span className="text-slate-400 font-semibold">{attrKey}:</span>
      <span>{isColor ? colorMeta.label : value}</span>
    </span>
  )
}

/**
 * Top-level Dynamic Key-Value Attribute Editor with Inline Custom Color Picker
 * Used inside both "Add Custom Variant" and "Edit Variant Details" modals
 */
function VariantAttributeEditor({ attrRows, onChangeRows, options, syncToOptions, setSyncToOptions }) {
  const updateRow = (uid, field, val) => {
    onChangeRows(attrRows.map(r => (r._uid === uid ? { ...r, [field]: val } : r)))
  }

  const removeRow = (uid) => {
    onChangeRows(attrRows.filter(r => r._uid !== uid))
  }

  const addRow = () => {
    const usedKeys = new Set(attrRows.map(r => r.key.toLowerCase().trim()))
    const unusedOption = options.find(o => !usedKeys.has(o.name.toLowerCase().trim()))
    onChangeRows([
      ...attrRows,
      makeAttrRow(unusedOption ? unusedOption.name : '', unusedOption?.values?.[0] || '')
    ])
  }

  const optionNameListId = 'variant_studio_attr_names'

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-700 block">
            Variant Attributes & Custom Properties
          </span>
          <span className="text-[10px] text-slate-400">
            Pick an existing value OR type any custom color, size, edition, flavor, or finish.
          </span>
        </div>
        <button
          type="button"
          onClick={addRow}
          className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/70 text-[11px] font-black transition-all flex-shrink-0"
        >
          + Custom Attribute
        </button>
      </div>

      <datalist id={optionNameListId}>
        {PRESET_OPTIONS.map(p => (
          <option key={p.name} value={p.name} />
        ))}
        {options.map(o => (
          <option key={`opt_${o.name}`} value={o.name} />
        ))}
      </datalist>

      <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
        {attrRows.map((row) => {
          const matchedOption = options.find(
            o => o.name.toLowerCase().trim() === String(row.key || '').toLowerCase().trim()
          )
          const isColor = isColorAttributeName(row.key)
          const colorMeta = isColor ? parseColorValue(row.value) : null
          const presetObj = PRESET_OPTIONS.find(
            p => p.name.toLowerCase() === String(row.key || '').toLowerCase().trim()
          )
          const quickChoices = matchedOption?.values?.length
            ? matchedOption.values
            : (presetObj?.suggestions?.slice(0, 6) || [])

          return (
            <div
              key={row._uid}
              className="p-3 rounded-2xl bg-slate-50/90 border border-slate-200/90 space-y-2"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  list={optionNameListId}
                  placeholder="Attribute (e.g. Color, Edition)"
                  value={row.key}
                  onChange={e => updateRow(row._uid, 'key', e.target.value)}
                  className="w-2/5 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                />

                <div className="flex-1 flex items-center gap-1.5">
                  {isColor && (
                    <label
                      className="relative w-8 h-8 rounded-xl border border-slate-300 overflow-hidden flex-shrink-0 cursor-pointer shadow-2xs"
                      title="Pick Custom Color Hex"
                      style={{ background: colorMeta?.cssBackground || '#4f46e5' }}
                    >
                      <input
                        type="color"
                        value={/^#[0-9A-F]{6}$/i.test(colorMeta?.hex) ? colorMeta.hex : '#4f46e5'}
                        onChange={e => {
                          const pickedHex = e.target.value.toUpperCase()
                          const currentLabel = formatColorDisplayName(row.value) || 'Custom Color'
                          updateRow(row._uid, 'value', formatColorWithHex(currentLabel, pickedHex))
                        }}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                      />
                    </label>
                  )}

                  <input
                    type="text"
                    placeholder={isColor ? 'Color name (e.g. Rose Gold or Custom #B91C1C)' : `Value for ${row.key || 'attribute'}...`}
                    value={row.value}
                    onChange={e => updateRow(row._uid, 'value', e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                  />
                </div>

                {attrRows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(row._uid)}
                    className="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center justify-center flex-shrink-0"
                    title="Remove attribute"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Quick Pick Chips for existing values / color palette */}
              {(quickChoices.length > 0 || isColor) && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {quickChoices.map(choice => {
                    const active = String(row.value || '').toLowerCase() === choice.toLowerCase()
                    const cMeta = isColor ? parseColorValue(choice) : null
                    return (
                      <button
                        key={choice}
                        type="button"
                        onClick={() => updateRow(row._uid, 'value', choice)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-all ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        {cMeta && (
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/15"
                            style={{ background: cMeta.cssBackground }}
                          />
                        )}
                        <span>{cMeta ? cMeta.label : choice}</span>
                      </button>
                    )
                  })}
                  {isColor && quickChoices.length === 0 && PRESET_COLOR_SWATCHES.slice(0, 10).map(sw => (
                    <button
                      key={sw.name}
                      type="button"
                      onClick={() => updateRow(row._uid, 'value', sw.name)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 hover:border-indigo-300 text-[10px] font-bold text-slate-600"
                      title={sw.name}
                    >
                      <span className="w-2.5 h-2.5 rounded-full border border-black/15" style={{ background: sw.hex }} />
                      <span>{sw.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 cursor-pointer select-none pt-1">
        <input
          type="checkbox"
          checked={syncToOptions}
          onChange={e => setSyncToOptions(e.target.checked)}
          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        <span>Auto-sync new custom option names & values into Product Options (recommended for storefront selectors)</span>
      </label>
    </div>
  )
}

export default function BusinessVariants() {
  const { notify } = useToast()
  const { id: paramId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()

  const editBackdropDownRef = useRef(false)
  const addBackdropDownRef = useRef(false)

  const selectedProductId = paramId || searchParams.get('productId') || ''

  // All store products for selector
  const [allProducts, setAllProducts] = useState([])
  const [loadingProducts, setLoadingProducts] = useState(true)

  // Active selected product
  const [product, setProduct] = useState(null)
  const [loadingProduct, setLoadingProduct] = useState(false)

  // Options & Values state
  const [options, setOptions] = useState([])
  const [savingOptions, setSavingOptions] = useState(false)
  const [customOptionName, setCustomOptionName] = useState('')
  const [renamingOpt, setRenamingOpt] = useState(null) // { oldName, newName }
  const [tagInputs, setTagInputs] = useState({})
  const [colorDrafts, setColorDrafts] = useState({}) // { [optName]: { name, hex } }

  // Studio tabs: 'list' | 'options'
  const [activeTab, setActiveTab] = useState('list')

  // Search, Filtering & Multi-Selection
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedIds, setSelectedIds] = useState([])

  // Inline spreadsheet edits: { [variantId]: { price, mrp, stock, sku, weight } }
  const [inlineEdits, setInlineEdits] = useState({})
  const [savingRowId, setSavingRowId] = useState(null)
  const [savingAll, setSavingAll] = useState(false)

  // Bulk actions toolbar
  const [showBulkBar, setShowBulkBar] = useState(false)
  const [bulkPrice, setBulkPrice] = useState('')
  const [bulkMrp, setBulkMrp] = useState('')
  const [bulkPriceDelta, setBulkPriceDelta] = useState('')
  const [bulkPriceDeltaType, setBulkPriceDeltaType] = useState('percent') // 'percent' | 'fixed'
  const [bulkStock, setBulkStock] = useState('')
  const [bulkStockMode, setBulkStockMode] = useState('set') // 'set' | 'add'
  const [bulkWeight, setBulkWeight] = useState('')
  const [isBulkApplying, setIsBulkApplying] = useState(false)

  // Matrix generation defaults
  const [genPrice, setGenPrice] = useState('')
  const [genMrp, setGenMrp] = useState('')
  const [genStock, setGenStock] = useState('10')
  const [genWeight, setGenWeight] = useState('')
  const [genSkuPrefix, setGenSkuPrefix] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)

  // Modals
  const [editingVariant, setEditingVariant] = useState(null)
  const [editAttrRows, setEditAttrRows] = useState([])
  const [editSyncToOptions, setEditSyncToOptions] = useState(true)

  const [variantToDelete, setVariantToDelete] = useState(null)

  const [showAddModal, setShowAddModal] = useState(false)
  const [newAttrRows, setNewAttrRows] = useState([])
  const [addSyncToOptions, setAddSyncToOptions] = useState(true)
  const [newVariantData, setNewVariantData] = useState({
    price: '',
    mrp: '',
    stock: '10',
    sku: '',
    weight: '0',
    length: '0',
    width: '0',
    height: '0',
    images: [],
    isActive: true
  })

  // Fetch all products for quick switcher
  const loadAllProducts = async () => {
    setLoadingProducts(true)
    try {
      const res = await api.get('/api/stores/products')
      const list = Array.isArray(res.data) ? res.data : []
      setAllProducts(list)

      if (!selectedProductId && list.length > 0) {
        const withVariants = list.find(p => p.variants && p.variants.length > 0)
        const target = withVariants || list[0]
        setSearchParams({ productId: target._id }, { replace: true })
      }
    } catch (err) {
      console.error('Failed to load products list:', err)
      notify('Failed to load product catalog', 'error')
    } finally {
      setLoadingProducts(false)
    }
  }

  // Fetch active product details
  const loadProductDetail = async (prodId) => {
    if (!prodId) {
      setProduct(null)
      return
    }
    setLoadingProduct(true)
    try {
      const { data } = await api.get(`/api/stores/products/${prodId}`)
      setProduct(data)
      setInlineEdits({})
      setSelectedIds([])

      setGenPrice(String(data.originalStorePrice ?? data.price ?? ''))
      setGenMrp(String(data.mrp || ''))
      setGenWeight(String(data.weight || '0'))

      const nameParts = (data.name || '').split(' ').filter(Boolean)
      const prefix = (nameParts.length >= 2 ? nameParts.map(p => p[0]).join('') : (data.name || 'PRD'))
        .replace(/[^A-Za-z0-9]/g, '')
        .substring(0, 4)
        .toUpperCase() || 'PRD'
      setGenSkuPrefix(prefix)

      const parsed = parseProductOptions(data)
      setOptions(parsed)

      if ((data.variants || []).length === 0 && parsed.length === 0) {
        setActiveTab('options')
      }
    } catch (err) {
      console.error('Failed to load product:', err)
      notify(err.response?.data?.error || 'Failed to load product', 'error')
      setProduct(null)
    } finally {
      setLoadingProduct(false)
    }
  }

  useEffect(() => {
    loadAllProducts()
  }, [])

  useEffect(() => {
    if (selectedProductId) {
      loadProductDetail(selectedProductId)
    }
  }, [selectedProductId])

  // Save options to backend
  const saveOptionsToBackend = async (newOptions, silent = false) => {
    if (!product?._id) return
    setSavingOptions(true)
    const formatted = formatOptionsForSave(newOptions)
    try {
      try {
        await api.put(`/api/stores/products/${product._id}/attributes`, { attributes: formatted })
      } catch {
        await api.put(`/api/stores/products/${product._id}`, { attributes: formatted })
      }
      setProduct(prev => (prev ? { ...prev, attributes: formatted } : null))
      if (!silent) notify('Options saved successfully', 'success')
    } catch (err) {
      console.error('Failed to save attributes:', err)
      notify(err.response?.data?.error || 'Failed to save options to server', 'error')
    } finally {
      setSavingOptions(false)
    }
  }

  // Merge new custom attribute key/values into product.attributes automatically
  const mergeAttributesIntoOptions = async (attrsObj) => {
    const entries = Object.entries(attrsObj || {}).filter(([k, val]) => k.trim() && String(val).trim())
    if (entries.length === 0) return

    let changed = false
    const nextOptions = options.map(o => ({ ...o, values: [...o.values] }))

    entries.forEach(([k, val]) => {
      const cleanK = k.trim()
      const cleanV = String(val).trim()
      const optIdx = nextOptions.findIndex(o => o.name.toLowerCase() === cleanK.toLowerCase())
      if (optIdx === -1) {
        nextOptions.push({ name: cleanK, values: [cleanV] })
        changed = true
      } else {
        const exists = nextOptions[optIdx].values.some(v => v.toLowerCase() === cleanV.toLowerCase())
        if (!exists) {
          nextOptions[optIdx].values.push(cleanV)
          changed = true
        }
      }
    })

    if (changed) {
      setOptions(nextOptions)
      await saveOptionsToBackend(nextOptions, true)
    }
  }

  // Add Option
  const handleAddOption = (nameToAdd) => {
    const cleanName = (nameToAdd || customOptionName || '').trim()
    if (!cleanName) return

    const lower = cleanName.toLowerCase()
    if (options.some(o => o.name.toLowerCase() === lower)) {
      notify(`Option "${cleanName}" already exists`, 'info')
      setCustomOptionName('')
      return
    }

    const nextOptions = [...options, { name: cleanName, values: [] }]
    setOptions(nextOptions)
    setCustomOptionName('')
    saveOptionsToBackend(nextOptions)
  }

  // Rename Option
  const handleConfirmRenameOption = () => {
    if (!renamingOpt) return
    const nextName = renamingOpt.newName.trim()
    if (!nextName || nextName.toLowerCase() === renamingOpt.oldName.toLowerCase()) {
      setRenamingOpt(null)
      return
    }
    if (options.some(o => o.name.toLowerCase() === nextName.toLowerCase())) {
      notify(`Option "${nextName}" already exists`, 'error')
      return
    }
    const nextOptions = options.map(o =>
      o.name.toLowerCase() === renamingOpt.oldName.toLowerCase() ? { ...o, name: nextName } : o
    )
    setOptions(nextOptions)
    setRenamingOpt(null)
    saveOptionsToBackend(nextOptions)
  }

  // Reorder Option
  const handleMoveOption = (idx, direction) => {
    const targetIdx = idx + direction
    if (targetIdx < 0 || targetIdx >= options.length) return
    const nextOptions = [...options]
    const [moved] = nextOptions.splice(idx, 1)
    nextOptions.splice(targetIdx, 0, moved)
    setOptions(nextOptions)
    saveOptionsToBackend(nextOptions)
  }

  // Remove Entire Option
  const handleRemoveOption = (optName) => {
    if (!window.confirm(`Remove option "${optName}" from options list? Existing variants keep their data.`)) {
      return
    }
    const nextOptions = options.filter(o => o.name.toLowerCase() !== optName.toLowerCase())
    setOptions(nextOptions)
    saveOptionsToBackend(nextOptions)
  }

  // Add Tag / Value to an Option
  const handleAddValueToOption = (optName, rawVal) => {
    const clean = (rawVal || '').trim()
    if (!clean) return

    const newValues = clean.split(',').map(s => s.trim()).filter(Boolean)
    if (newValues.length === 0) return

    let addedCount = 0
    const nextOptions = options.map(opt => {
      if (opt.name.toLowerCase() === optName.toLowerCase()) {
        const existingSet = new Set(opt.values.map(v => v.toLowerCase()))
        const toAdd = newValues.filter(v => !existingSet.has(v.toLowerCase()))
        addedCount = toAdd.length
        return {
          ...opt,
          values: [...opt.values, ...toAdd]
        }
      }
      return opt
    })

    if (addedCount === 0) {
      notify('Value already exists in this option', 'info')
      setTagInputs(prev => ({ ...prev, [optName]: '' }))
      return
    }

    setOptions(nextOptions)
    setTagInputs(prev => ({ ...prev, [optName]: '' }))
    saveOptionsToBackend(nextOptions)
  }

  // Add Custom Color (Name + Hex) to Color/Shade/Finish option
  const handleAddCustomColorToOption = (optName) => {
    const draft = colorDrafts[optName] || { name: '', hex: '#4F46E5' }
    const colorName = String(draft.name || '').trim()
    const colorHex = String(draft.hex || '#4F46E5').trim()
    if (!colorName) {
      notify('Please enter a color name (e.g. Sambalpuri Crimson)', 'error')
      return
    }
    const formattedColor = formatColorWithHex(colorName, colorHex)
    handleAddValueToOption(optName, formattedColor)
    setColorDrafts(prev => ({ ...prev, [optName]: { name: '', hex: colorHex } }))
  }

  // Remove Tag / Value
  const handleRemoveValueFromOption = (optName, valToRemove) => {
    const nextOptions = options.map(opt => {
      if (opt.name.toLowerCase() === optName.toLowerCase()) {
        return {
          ...opt,
          values: opt.values.filter(v => v.toLowerCase() !== valToRemove.toLowerCase())
        }
      }
      return opt
    })
    setOptions(nextOptions)
    saveOptionsToBackend(nextOptions)
  }

  // Update Variant Display Style (Selector vs Matrix)
  const toggleDisplayType = async () => {
    if (!product?._id) return
    const nextType = product.variantDisplayType === 'matrix' ? 'selector' : 'matrix'
    try {
      await api.put(`/api/stores/products/${product._id}`, { variantDisplayType: nextType })
      setProduct(prev => (prev ? { ...prev, variantDisplayType: nextType } : null))
      notify(`Storefront display set to ${nextType === 'matrix' ? 'Bulk Matrix' : 'Visual Selector'}`, 'success')
    } catch {
      notify('Failed to update display style', 'error')
    }
  }

  // Cartesian Product Generator for Missing Combinations
  const missingCombinations = useMemo(() => {
    if (!product) return []
    const activeOpts = options.filter(o => o.values && o.values.length > 0)
    if (activeOpts.length === 0) return []

    const combine = (index, current) => {
      if (index === activeOpts.length) return [current]
      const result = []
      for (const val of activeOpts[index].values) {
        result.push(...combine(index + 1, { ...current, [activeOpts[index].name]: val }))
      }
      return result
    }

    const all = combine(0, {})

    const existing = (product.variants || []).map(v => {
      const vAttrs = getAttrMap(v)
      const normalized = {}
      Object.entries(vAttrs).forEach(([k, val]) => {
        normalized[k.toLowerCase().trim()] = String(val).toLowerCase().trim()
      })
      return JSON.stringify(
        Object.keys(normalized)
          .sort()
          .reduce((acc, k) => {
            acc[k] = normalized[k]
            return acc
          }, {})
      )
    })

    return all.filter(combo => {
      const normalized = {}
      Object.entries(combo).forEach(([k, val]) => {
        normalized[k.toLowerCase().trim()] = String(val).toLowerCase().trim()
      })
      const keyStr = JSON.stringify(
        Object.keys(normalized)
          .sort()
          .reduce((acc, k) => {
            acc[k] = normalized[k]
            return acc
          }, {})
      )
      return !existing.includes(keyStr)
    })
  }, [product, options])

  const getSkuForCombination = (combo) => buildCleanSku(genSkuPrefix, combo)

  const handleAddSingleCombination = async (combo) => {
    try {
      const parsedPrice = Number(genPrice !== '' ? genPrice : (product.originalStorePrice ?? product.price ?? 0))
      const price = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0
      const parsedMrp = genMrp !== '' ? Number(genMrp) : undefined
      const mrp = Number.isFinite(parsedMrp) && parsedMrp > 0 ? parsedMrp : undefined
      const parsedStock = Number(genStock !== '' ? genStock : 10)
      const stock = Number.isFinite(parsedStock) && parsedStock >= 0 ? parsedStock : 0
      const parsedWeight = Number(genWeight !== '' ? genWeight : (product.weight || 0))
      const weight = Number.isFinite(parsedWeight) && parsedWeight >= 0 ? parsedWeight : 0
      const sku = getSkuForCombination(combo)
      const images = Array.isArray(product.images)
        ? product.images.map(i => (typeof i === 'string' ? { url: i } : i)).filter(i => i?.url)
        : []

      await api.post(`/api/stores/products/${product._id}/variants`, {
        attributes: combo,
        price,
        mrp,
        stock,
        weight,
        length: Number(product.length || 0),
        width: Number(product.width || 0),
        height: Number(product.height || 0),
        images,
        sku,
        autoResolveSku: true,
        isActive: true
      })
      notify(`Variant ${Object.values(combo).map(formatColorDisplayName).join(' / ')} added!`, 'success')
      loadProductDetail(product._id)
    } catch (err) {
      notify(err.response?.data?.message || err.response?.data?.error || 'Failed to add variant', 'error')
    }
  }

  const handleGenerateAllCombinations = async () => {
    if (!missingCombinations.length) return
    setIsGenerating(true)
    let created = 0
    let failed = 0
    let firstError = ''
    const parsedPrice = Number(genPrice !== '' ? genPrice : (product.originalStorePrice ?? product.price ?? 0))
    const price = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0
    const parsedMrp = genMrp !== '' ? Number(genMrp) : undefined
    const mrp = Number.isFinite(parsedMrp) && parsedMrp > 0 ? parsedMrp : undefined
    const parsedStock = Number(genStock !== '' ? genStock : 10)
    const stock = Number.isFinite(parsedStock) && parsedStock >= 0 ? parsedStock : 0
    const parsedWeight = Number(genWeight !== '' ? genWeight : (product.weight || 0))
    const weight = Number.isFinite(parsedWeight) && parsedWeight >= 0 ? parsedWeight : 0
    const images = Array.isArray(product.images)
      ? product.images.map(i => (typeof i === 'string' ? { url: i } : i)).filter(i => i?.url)
      : []

    for (const combo of missingCombinations) {
      try {
        await api.post(`/api/stores/products/${product._id}/variants`, {
          attributes: combo,
          price,
          mrp,
          stock,
          weight,
          length: Number(product.length || 0),
          width: Number(product.width || 0),
          height: Number(product.height || 0),
          images,
          sku: getSkuForCombination(combo),
          autoResolveSku: true,
          isActive: true
        })
        created++
      } catch (err) {
        failed++
        if (!firstError) {
          firstError = err.response?.data?.message || err.response?.data?.error || 'Failed to create variant'
        }
        console.error('Failed to create variant combination:', combo, err)
      }
    }

    setIsGenerating(false)
    if (created === 0) {
      notify(firstError || 'No variants were created. Please check variant attributes and defaults.', 'error')
      return
    }
    if (failed > 0) {
      notify(`Created ${created} new variants (${failed} failed: ${firstError})`, 'info')
    } else {
      notify(`Successfully generated ${created} new variants!`, 'success')
    }
    setActiveTab('list')
    loadProductDetail(product._id)
  }

  // Inline Spreadsheet edits
  const handleInlineChange = (variantId, field, val) => {
    setInlineEdits(prev => ({
      ...prev,
      [variantId]: {
        ...(prev[variantId] || {}),
        [field]: val
      }
    }))
  }

  const saveInlineVariant = async (v) => {
    const edits = inlineEdits[v._id]
    if (!edits) return
    setSavingRowId(v._id)
    try {
      const payload = {
        price: edits.price !== undefined ? Number(edits.price) : Number(v.originalStorePrice ?? v.price),
        mrp: edits.mrp !== undefined ? (edits.mrp === '' ? null : Number(edits.mrp)) : v.mrp,
        stock: edits.stock !== undefined ? Number(edits.stock) : Number(v.stock || 0),
        weight: edits.weight !== undefined ? Number(edits.weight || 0) : Number(v.weight || 0),
        sku: edits.sku !== undefined ? edits.sku : v.sku
      }
      await api.put(`/api/stores/products/${product._id}/variants/${v._id}`, payload)
      notify('Variant saved', 'success')
      setInlineEdits(prev => {
        const next = { ...prev }
        delete next[v._id]
        return next
      })
      loadProductDetail(product._id)
    } catch (err) {
      notify(err.response?.data?.error || err.response?.data?.message || 'Failed to save variant', 'error')
    } finally {
      setSavingRowId(null)
    }
  }

  const saveAllInlineVariants = async () => {
    const variantIds = Object.keys(inlineEdits)
    if (!variantIds.length) return
    setSavingAll(true)
    let saved = 0
    for (const vid of variantIds) {
      const v = (product.variants || []).find(x => x._id === vid)
      if (!v) continue
      const edits = inlineEdits[vid]
      try {
        const payload = {
          price: edits.price !== undefined ? Number(edits.price) : Number(v.originalStorePrice ?? v.price),
          mrp: edits.mrp !== undefined ? (edits.mrp === '' ? null : Number(edits.mrp)) : v.mrp,
          stock: edits.stock !== undefined ? Number(edits.stock) : Number(v.stock || 0),
          weight: edits.weight !== undefined ? Number(edits.weight || 0) : Number(v.weight || 0),
          sku: edits.sku !== undefined ? edits.sku : v.sku
        }
        await api.put(`/api/stores/products/${product._id}/variants/${vid}`, payload)
        saved++
      } catch (err) {
        console.error(`Failed to save variant ${vid}:`, err)
      }
    }
    setSavingAll(false)
    setInlineEdits({})
    notify(`Saved ${saved} variants successfully!`, 'success')
    loadProductDetail(product._id)
  }

  const toggleVariantStatus = async (v) => {
    try {
      const currentActive = v.isActive !== false
      await api.put(`/api/stores/products/${product._id}/variants/${v._id}`, {
        isActive: !currentActive
      })
      notify(`Variant marked as ${!currentActive ? 'Live' : 'Hidden'}`, 'success')
      loadProductDetail(product._id)
    } catch {
      notify('Failed to update status', 'error')
    }
  }

  // Bulk Target Variants (Selected IDs if checked, else All)
  const bulkTargets = useMemo(() => {
    const all = product?.variants || []
    if (selectedIds.length > 0) {
      const idSet = new Set(selectedIds)
      return all.filter(v => idSet.has(v._id))
    }
    return all
  }, [product, selectedIds])

  const handleBulkApplyPrice = async () => {
    const pVal = Number(bulkPrice)
    if (isNaN(pVal) || pVal < 0 || bulkPrice === '') return notify('Enter a valid fixed price', 'error')
    setIsBulkApplying(true)
    let count = 0
    for (const v of bulkTargets) {
      try {
        const payload = { price: pVal }
        if (bulkMrp !== '') payload.mrp = Number(bulkMrp)
        await api.put(`/api/stores/products/${product._id}/variants/${v._id}`, payload)
        count++
      } catch {}
    }
    setIsBulkApplying(false)
    setBulkPrice('')
    setBulkMrp('')
    notify(`Updated fixed price for ${count} variants!`, 'success')
    loadProductDetail(product._id)
  }

  const handleBulkAdjustPrice = async (sign) => {
    const dVal = Number(bulkPriceDelta)
    if (isNaN(dVal) || dVal <= 0) return notify('Enter a valid adjustment amount', 'error')
    setIsBulkApplying(true)
    let count = 0
    for (const v of bulkTargets) {
      const baseP = Number(v.originalStorePrice ?? v.price ?? 0)
      const delta = bulkPriceDeltaType === 'percent' ? (baseP * dVal) / 100 : dVal
      const nextPrice = Math.max(0, Math.round((baseP + sign * delta) * 100) / 100)
      try {
        await api.put(`/api/stores/products/${product._id}/variants/${v._id}`, { price: nextPrice })
        count++
      } catch {}
    }
    setIsBulkApplying(false)
    setBulkPriceDelta('')
    notify(`Adjusted price for ${count} variants!`, 'success')
    loadProductDetail(product._id)
  }

  const handleBulkApplyStock = async () => {
    const sVal = parseInt(bulkStock, 10)
    if (isNaN(sVal) || (bulkStockMode === 'set' && sVal < 0)) {
      return notify('Enter a valid stock quantity', 'error')
    }
    setIsBulkApplying(true)
    let count = 0
    for (const v of bulkTargets) {
      const nextStock = bulkStockMode === 'add' ? Math.max(0, Number(v.stock || 0) + sVal) : sVal
      try {
        await api.put(`/api/stores/products/${product._id}/variants/${v._id}`, { stock: nextStock })
        count++
      } catch {}
    }
    setIsBulkApplying(false)
    setBulkStock('')
    notify(`Updated stock for ${count} variants!`, 'success')
    loadProductDetail(product._id)
  }

  const handleBulkApplyWeight = async () => {
    const wVal = Number(bulkWeight)
    if (isNaN(wVal) || wVal < 0 || bulkWeight === '') return notify('Enter a valid weight in grams', 'error')
    setIsBulkApplying(true)
    let count = 0
    for (const v of bulkTargets) {
      try {
        await api.put(`/api/stores/products/${product._id}/variants/${v._id}`, { weight: wVal })
        count++
      } catch {}
    }
    setIsBulkApplying(false)
    setBulkWeight('')
    notify(`Updated weight for ${count} variants!`, 'success')
    loadProductDetail(product._id)
  }

  const handleBulkSetStatus = async (isActive) => {
    setIsBulkApplying(true)
    let count = 0
    for (const v of bulkTargets) {
      try {
        await api.put(`/api/stores/products/${product._id}/variants/${v._id}`, { isActive })
        count++
      } catch {}
    }
    setIsBulkApplying(false)
    notify(`Marked ${count} variants as ${isActive ? 'Live' : 'Hidden'}!`, 'success')
    loadProductDetail(product._id)
  }

  const handleAutoGenerateSkus = async () => {
    setIsBulkApplying(true)
    let count = 0
    for (const v of bulkTargets) {
      try {
        const vAttrs = getAttrMap(v)
        const autoSku = getSkuForCombination(vAttrs)
        await api.put(`/api/stores/products/${product._id}/variants/${v._id}`, { sku: autoSku, autoResolveSku: true })
        count++
      } catch {}
    }
    setIsBulkApplying(false)
    notify(`Generated clean SKUs for ${count} variants!`, 'success')
    loadProductDetail(product._id)
  }

  // Delete Variant with Password Confirmation
  const confirmDeleteVariant = async (password) => {
    if (!variantToDelete) return
    try {
      await api.delete(`/api/stores/products/${product._id}/variants/${variantToDelete._id}`, {
        headers: { 'X-Action-Password': password },
        data: { password }
      })
      notify('Variant deleted successfully', 'success')
      setVariantToDelete(null)
      loadProductDetail(product._id)
    } catch (err) {
      notify(err.response?.data?.error || 'Delete failed', 'error')
      throw err
    }
  }

  // Open Edit Modal
  const openEditVariantModal = (v) => {
    const vAttrs = getAttrMap(v)
    setEditAttrRows(attrsObjToRows(vAttrs, options))
    setEditSyncToOptions(true)
    setEditingVariant({
      ...v,
      price: String(v.originalStorePrice ?? v.price ?? ''),
      mrp: v.mrp != null ? String(v.mrp) : '',
      stock: v.stock != null ? String(v.stock) : '0',
      weight: v.weight != null ? String(v.weight) : '0',
      length: v.length != null ? String(v.length) : '0',
      width: v.width != null ? String(v.width) : '0',
      height: v.height != null ? String(v.height) : '0',
      sku: v.sku || '',
      isActive: v.isActive !== false,
      imageUrls: (v.images || []).map(img => (typeof img === 'string' ? img : img.url)).filter(Boolean)
    })
  }

  // Full Variant Update from Modal
  const handleUpdateVariantModal = async (e) => {
    e.preventDefault()
    const attrsObj = rowsToAttrsObj(editAttrRows)
    if (Object.keys(attrsObj).length === 0) {
      return notify('Please keep at least one attribute (e.g. Color, Size, Edition)', 'error')
    }

    try {
      const rawImgs = editingVariant.imageUrls || []
      const images = rawImgs.map(url => ({ url }))

      await api.put(`/api/stores/products/${product._id}/variants/${editingVariant._id}`, {
        attributes: attrsObj,
        price: Number(editingVariant.price),
        mrp: editingVariant.mrp ? Number(editingVariant.mrp) : null,
        stock: Number(editingVariant.stock || 0),
        weight: Number(editingVariant.weight || 0),
        length: Number(editingVariant.length || 0),
        width: Number(editingVariant.width || 0),
        height: Number(editingVariant.height || 0),
        sku: editingVariant.sku || undefined,
        isActive: editingVariant.isActive !== false,
        images
      })

      if (editSyncToOptions) {
        await mergeAttributesIntoOptions(attrsObj)
      }

      notify('Variant details updated', 'success')
      setEditingVariant(null)
      loadProductDetail(product._id)
    } catch (err) {
      notify(err.response?.data?.error || err.response?.data?.message || 'Failed to update variant', 'error')
    }
  }

  // Apply Edit Modal's photos to all variants sharing the same Color/Finish/Shade
  const handleApplyPhotosToSameColor = async () => {
    if (!editingVariant || !(editingVariant.imageUrls || []).length) {
      return notify('Upload at least one image first', 'error')
    }
    const currentAttrs = rowsToAttrsObj(editAttrRows)
    const colorEntry = Object.entries(currentAttrs).find(([k]) => isColorAttributeName(k))
    if (!colorEntry) {
      return notify('No Color/Shade attribute found on this variant', 'info')
    }
    const [colorKey, colorVal] = colorEntry
    const images = editingVariant.imageUrls.map(url => ({ url }))

    let updated = 0
    for (const v of product?.variants || []) {
      const vAttrs = getAttrMap(v)
      const matched = Object.entries(vAttrs).some(
        ([k, val]) => k.toLowerCase() === colorKey.toLowerCase() && String(val).toLowerCase() === colorVal.toLowerCase()
      )
      if (matched) {
        try {
          await api.put(`/api/stores/products/${product._id}/variants/${v._id}`, { images })
          updated++
        } catch {}
      }
    }
    notify(`Applied photos to ${updated} "${formatColorDisplayName(colorVal)}" variant(s)!`, 'success')
    loadProductDetail(product._id)
  }

  // Open Add Modal (supports fresh OR cloning an existing variant!)
  const openAddCustomModal = (cloneFromVariant = null) => {
    const baseAttrs = cloneFromVariant
      ? getAttrMap(cloneFromVariant)
      : options.reduce((acc, opt) => {
          if (opt.values?.length) acc[opt.name] = opt.values[0]
          return acc
        }, {})

    setNewAttrRows(attrsObjToRows(baseAttrs, options))
    setAddSyncToOptions(true)

    const baseImgs = cloneFromVariant
      ? (cloneFromVariant.images || []).map(img => (typeof img === 'string' ? img : img.url)).filter(Boolean)
      : (product.images || []).map(img => (typeof img === 'string' ? img : img.url)).filter(Boolean)

    setNewVariantData({
      price: String(cloneFromVariant ? (cloneFromVariant.originalStorePrice ?? cloneFromVariant.price ?? '') : (product.originalStorePrice ?? product.price ?? '')),
      mrp: String(cloneFromVariant?.mrp ?? product.mrp ?? ''),
      stock: String(cloneFromVariant?.stock ?? '10'),
      sku: '',
      weight: String(cloneFromVariant?.weight ?? product.weight ?? '0'),
      length: String(cloneFromVariant?.length ?? product.length ?? '0'),
      width: String(cloneFromVariant?.width ?? product.width ?? '0'),
      height: String(cloneFromVariant?.height ?? product.height ?? '0'),
      images: baseImgs,
      isActive: true
    })
    setShowAddModal(true)
  }

  // Add Custom Single Variant Submit
  const handleCreateSingleVariant = async (e) => {
    e.preventDefault()
    const attrsObj = rowsToAttrsObj(newAttrRows)
    if (Object.keys(attrsObj).length === 0) {
      return notify('Please specify at least one attribute (e.g. Color: Rose Gold)', 'error')
    }

    try {
      const price = Number(newVariantData.price || product.originalStorePrice || product.price || 0)
      const mrp = newVariantData.mrp ? Number(newVariantData.mrp) : undefined
      const stock = Number(newVariantData.stock || 0)
      const manualSku = newVariantData.sku.trim()
      const sku = manualSku || getSkuForCombination(attrsObj)
      const images = (newVariantData.images || []).map(url => ({ url }))

      await api.post(`/api/stores/products/${product._id}/variants`, {
        attributes: attrsObj,
        price,
        mrp,
        stock,
        sku,
        autoResolveSku: !manualSku,
        weight: Number(newVariantData.weight || product.weight || 0),
        length: Number(newVariantData.length || product.length || 0),
        width: Number(newVariantData.width || product.width || 0),
        height: Number(newVariantData.height || product.height || 0),
        images,
        isActive: newVariantData.isActive !== false
      })

      if (addSyncToOptions) {
        await mergeAttributesIntoOptions(attrsObj)
      }

      notify('Custom variant added successfully!', 'success')
      setShowAddModal(false)
      loadProductDetail(product._id)
    } catch (err) {
      notify(err.response?.data?.error || err.response?.data?.message || 'Failed to add variant', 'error')
    }
  }

  // Filtered variants
  const variants = product?.variants || []
  const filteredVariants = useMemo(() => {
    return variants.filter(v => {
      const vAttrs = getAttrMap(v)
      const attrString = Object.entries(vAttrs)
        .map(([k, val]) => `${k} ${val} ${formatColorDisplayName(val)}`)
        .join(' ')
        .toLowerCase()
      const skuString = (v.sku || '').toLowerCase()
      const query = searchQuery.trim().toLowerCase()
      const matchesSearch = !query || attrString.includes(query) || skuString.includes(query)

      if (!matchesSearch) return false

      if (statusFilter === 'live') return v.isActive !== false
      if (statusFilter === 'hidden') return v.isActive === false
      if (statusFilter === 'in_stock') return (v.stock || 0) > 0
      if (statusFilter === 'out_of_stock') return (v.stock || 0) <= 0
      return true
    })
  }, [variants, searchQuery, statusFilter])

  const allFilteredSelected =
    filteredVariants.length > 0 && filteredVariants.every(v => selectedIds.includes(v._id))

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const visibleIds = new Set(filteredVariants.map(v => v._id))
      setSelectedIds(prev => prev.filter(id => !visibleIds.has(id)))
    } else {
      const next = new Set(selectedIds)
      filteredVariants.forEach(v => next.add(v._id))
      setSelectedIds(Array.from(next))
    }
  }

  const toggleRowSelection = (vid) => {
    setSelectedIds(prev => (prev.includes(vid) ? prev.filter(x => x !== vid) : [...prev, vid]))
  }

  const totalVariantStock = variants.reduce((sum, v) => sum + (v.stock || 0), 0)
  const prices = variants.map(v => Number(v.price || 0)).filter(p => p > 0)
  const minPrice = prices.length ? Math.min(...prices) : Number(product?.price || 0)
  const maxPrice = prices.length ? Math.max(...prices) : Number(product?.price || 0)
  const unsavedCount = Object.keys(inlineEdits).length

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-1 sm:px-4 py-2 sm:py-4 font-sans text-slate-800">
      {/* ─── TOP BREADCRUMB & HEADER ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs">
        <div className="flex items-center gap-3">
          <Link
            to="/business/products"
            className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-all flex-shrink-0 font-bold"
            title="Back to Products"
          >
            ←
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600">Product Studio</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
                Advanced Variant Manager
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-0.5">
              Variant Management Studio
            </h1>
          </div>
        </div>

        {/* Product Quick-Select Switcher Dropdown */}
        <div className="relative w-full sm:w-80">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Active Store Product
          </div>
          <select
            value={selectedProductId}
            onChange={(e) => {
              const val = e.target.value
              if (val) setSearchParams({ productId: val })
            }}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-slate-900 outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all cursor-pointer"
          >
            {loadingProducts ? (
              <option>Loading products...</option>
            ) : allProducts.length === 0 ? (
              <option>No products found</option>
            ) : (
              allProducts.map(p => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.variants?.length || 0} variants)
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {loadingProduct ? (
        <div className="min-h-[400px] flex items-center justify-center bg-white rounded-3xl border border-slate-200/80 p-12">
          <LoadingSpinner text="Loading variant studio..." />
        </div>
      ) : !product ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-4 shadow-xs">
          <div className="text-4xl">📦</div>
          <h2 className="text-lg font-black text-slate-800">No Product Selected</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Select a product from the dropdown above or visit your product catalog to choose an item.
          </p>
          <Link
            to="/business/products"
            className="inline-flex px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs uppercase tracking-wider transition-all"
          >
            View Products Catalog
          </Link>
        </div>
      ) : (
        <>
          {/* ─── ACTIVE PRODUCT HERO BANNER ─── */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-4 sm:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5 relative overflow-hidden">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-slate-50 border border-slate-200 p-1 flex-shrink-0 overflow-hidden flex items-center justify-center">
                {product.images?.[0] ? (
                  <img
                    src={product.images[0].url || product.images[0]}
                    alt={product.name}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <span className="text-2xl sm:text-3xl">📦</span>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                    {product.category?.name || 'General Product'}
                  </span>
                  {product.brand?.name && (
                    <>
                      <span className="text-slate-300">•</span>
                      <span className="text-xs font-semibold text-slate-500">{product.brand.name}</span>
                    </>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      product.isActive !== false
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {product.isActive !== false ? 'Live on Store' : 'Draft / Inactive'}
                  </span>
                  <button
                    type="button"
                    onClick={toggleDisplayType}
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-violet-50 text-violet-700 border border-violet-200 hover:bg-violet-100 transition-colors"
                    title="Click to switch storefront display layout"
                  >
                    View: {product.variantDisplayType === 'matrix' ? 'Matrix' : 'Selector Swatches'} ⇄
                  </button>
                </div>
                <h2 className="text-base sm:text-lg font-black text-slate-900 truncate mt-1">
                  {product.name}
                </h2>
                <div className="text-xs text-slate-500 font-medium mt-1 flex items-center gap-3 flex-wrap">
                  <span>Base Price: <strong className="text-slate-800 font-bold">₹{product.originalStorePrice ?? product.price}</strong></span>
                  {product.mrp && <span>MRP: <strong className="text-slate-500 line-through">₹{product.mrp}</strong></span>}
                  {product.sku && <span>SKU: <strong className="font-mono text-slate-700">{product.sku}</strong></span>}
                </div>
              </div>
            </div>

            {/* Quick KPI Counters */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 flex-shrink-0 border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-6">
              <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Variants</div>
                <div className="text-base sm:text-lg font-black text-indigo-700 mt-0.5">{variants.length}</div>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Stock</div>
                <div className="text-base sm:text-lg font-black text-slate-900 mt-0.5">{totalVariantStock}</div>
              </div>
              <div className="bg-slate-50 rounded-2xl p-3 text-center border border-slate-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Price Range</div>
                <div className="text-xs sm:text-sm font-black text-emerald-700 mt-1">
                  {minPrice === maxPrice ? `₹${minPrice}` : `₹${minPrice}–${maxPrice}`}
                </div>
              </div>
            </div>
          </div>

          {/* ─── STUDIO TABS NAVIGATION BAR ─── */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('list')}
                className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeTab === 'list'
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                }`}
              >
                <span>📦 Variants & Inventory</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === 'list' ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {variants.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('options')}
                className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 ${
                  activeTab === 'options'
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                }`}
              >
                <span>🎨 Custom Options & Matrix</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === 'options' ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {options.length}
                </span>
                {missingCombinations.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" title="Combinations ready to generate" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
              {activeTab === 'list' && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowBulkBar(!showBulkBar)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                      showBulkBar || selectedIds.length > 0
                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    ⚡ Bulk Actions {selectedIds.length > 0 ? `(${selectedIds.length})` : ''} {showBulkBar ? '▲' : '▼'}
                  </button>

                  <button
                    type="button"
                    onClick={() => openAddCustomModal(null)}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs uppercase tracking-wider shadow-sm transition-all flex items-center gap-1.5"
                  >
                    <span>➕</span> Add Custom Variant
                  </button>
                </>
              )}

              {unsavedCount > 0 && (
                <button
                  type="button"
                  disabled={savingAll}
                  onClick={saveAllInlineVariants}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider shadow-sm transition-all flex items-center gap-1.5 animate-pulse"
                >
                  <span>💾</span> {savingAll ? 'Saving...' : `Save All (${unsavedCount})`}
                </button>
              )}
            </div>
          </div>

          {/* ══════════════ TAB 1: VARIANTS LIST & SPREADSHEET ══════════════ */}
          {activeTab === 'list' && (
            <div className="space-y-4">
              {/* Bulk Actions Panel */}
              {showBulkBar && (
                <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-900">
                        ⚡ Bulk Actions — Applying to {selectedIds.length > 0 ? `${selectedIds.length} Selected` : `All ${variants.length}`} Variant(s)
                      </span>
                      {selectedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedIds([])}
                          className="text-[11px] font-bold text-amber-700 underline"
                        >
                          Clear selection
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBulkBar(false)}
                      className="text-amber-800 hover:text-amber-950 font-bold text-xs"
                    >
                      ✕ Close
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* Bulk Fixed Price & MRP */}
                    <div className="bg-white p-3 rounded-xl border border-amber-200/80 space-y-2">
                      <div className="text-[11px] font-bold text-slate-700">Set Fixed Price / MRP:</div>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          placeholder="Price (₹)"
                          className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 focus:outline-none focus:border-amber-500"
                          value={bulkPrice}
                          onChange={e => setBulkPrice(e.target.value)}
                        />
                        <input
                          type="number"
                          placeholder="MRP"
                          className="w-24 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 focus:outline-none focus:border-amber-500"
                          value={bulkMrp}
                          onChange={e => setBulkMrp(e.target.value)}
                        />
                        <button
                          type="button"
                          disabled={isBulkApplying}
                          onClick={handleBulkApplyPrice}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg transition-all flex-shrink-0"
                        >
                          Apply
                        </button>
                      </div>
                    </div>

                    {/* Bulk % / ₹ Price Adjustment */}
                    <div className="bg-white p-3 rounded-xl border border-amber-200/80 space-y-2">
                      <div className="text-[11px] font-bold text-slate-700">Increase / Decrease Price:</div>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          placeholder="Amount"
                          className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 focus:outline-none focus:border-amber-500"
                          value={bulkPriceDelta}
                          onChange={e => setBulkPriceDelta(e.target.value)}
                        />
                        <select
                          value={bulkPriceDeltaType}
                          onChange={e => setBulkPriceDeltaType(e.target.value)}
                          className="px-2 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-slate-50"
                        >
                          <option value="percent">%</option>
                          <option value="fixed">₹</option>
                        </select>
                        <button
                          type="button"
                          disabled={isBulkApplying}
                          onClick={() => handleBulkAdjustPrice(1)}
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg"
                          title="Increase price"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          disabled={isBulkApplying}
                          onClick={() => handleBulkAdjustPrice(-1)}
                          className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg"
                          title="Decrease price"
                        >
                          −
                        </button>
                      </div>
                    </div>

                    {/* Bulk Stock */}
                    <div className="bg-white p-3 rounded-xl border border-amber-200/80 space-y-2">
                      <div className="text-[11px] font-bold text-slate-700">Stock Update:</div>
                      <div className="flex gap-1.5">
                        <select
                          value={bulkStockMode}
                          onChange={e => setBulkStockMode(e.target.value)}
                          className="px-2 py-1.5 text-xs font-bold rounded-lg border border-slate-200 bg-slate-50"
                        >
                          <option value="set">Set</option>
                          <option value="add">Add (+)</option>
                        </select>
                        <input
                          type="number"
                          placeholder="Qty"
                          className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 focus:outline-none focus:border-amber-500"
                          value={bulkStock}
                          onChange={e => setBulkStock(e.target.value)}
                        />
                        <button
                          type="button"
                          disabled={isBulkApplying}
                          onClick={handleBulkApplyStock}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg transition-all flex-shrink-0"
                        >
                          Apply
                        </button>
                      </div>
                    </div>

                    {/* Weight + Status + Auto SKUs */}
                    <div className="bg-white p-3 rounded-xl border border-amber-200/80 space-y-2">
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          placeholder="Weight (g)"
                          className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-200 focus:outline-none focus:border-amber-500"
                          value={bulkWeight}
                          onChange={e => setBulkWeight(e.target.value)}
                        />
                        <button
                          type="button"
                          disabled={isBulkApplying}
                          onClick={handleBulkApplyWeight}
                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg flex-shrink-0"
                        >
                          Set g
                        </button>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={isBulkApplying}
                          onClick={() => handleBulkSetStatus(true)}
                          className="flex-1 px-2 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold rounded-lg"
                        >
                          All Live
                        </button>
                        <button
                          type="button"
                          disabled={isBulkApplying}
                          onClick={() => handleBulkSetStatus(false)}
                          className="flex-1 px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold rounded-lg"
                        >
                          Hide
                        </button>
                        <button
                          type="button"
                          disabled={isBulkApplying}
                          onClick={handleAutoGenerateSkus}
                          className="flex-1 px-2 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold rounded-lg"
                          title="Auto-Generate Clean SKUs"
                        >
                          Auto SKUs
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Filters & Search Toolbar */}
              <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-xs">
                <div className="relative flex-1 max-w-sm">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search by custom color, attribute, or SKU..."
                    className="w-full pl-8 pr-7 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                  />
                  <span className="absolute left-2.5 top-2.5 text-slate-400 text-xs">🔍</span>
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-2 text-xs text-slate-400 hover:text-slate-600 font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                  {[
                    { id: 'all', label: 'All Variants' },
                    { id: 'live', label: 'Live' },
                    { id: 'hidden', label: 'Hidden' },
                    { id: 'in_stock', label: 'In Stock' },
                    { id: 'out_of_stock', label: 'Out of Stock' }
                  ].map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap flex-shrink-0 ${
                        statusFilter === f.id
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* DESKTOP SPREADSHEET TABLE */}
              <div className="hidden lg:block bg-white rounded-3xl border border-slate-200/90 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50/80 border-b border-slate-100 text-[10px] font-black uppercase text-slate-400 tracking-wider">
                        <th className="py-3 px-3 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={allFilteredSelected}
                            onChange={toggleSelectAllFiltered}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            title="Select all visible variants"
                          />
                        </th>
                        <th className="py-3 px-2 w-10">#</th>
                        <th className="py-3 px-3">Variant Attributes</th>
                        <th className="py-3 px-3 w-32">Selling Price (₹)</th>
                        <th className="py-3 px-3 w-28">MRP (₹)</th>
                        <th className="py-3 px-3 w-24">Stock</th>
                        <th className="py-3 px-3 w-24">Weight (g)</th>
                        <th className="py-3 px-3 w-40">SKU</th>
                        <th className="py-3 px-3 text-center w-20">Status</th>
                        <th className="py-3 px-3 text-right w-32">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredVariants.length === 0 ? (
                        <tr>
                          <td colSpan="10" className="py-12 text-center text-slate-400 font-medium">
                            <div className="text-3xl mb-1">🏷️</div>
                            No variants match your criteria.
                          </td>
                        </tr>
                      ) : (
                        filteredVariants.map((v, idx) => {
                          const vAttrs = getAttrMap(v)
                          const edits = inlineEdits[v._id] || {}
                          const isEdited = Object.keys(edits).length > 0
                          const currentPrice = edits.price !== undefined ? edits.price : (v.originalStorePrice ?? v.price ?? '')
                          const currentMrp = edits.mrp !== undefined ? edits.mrp : (v.mrp ?? '')
                          const currentStock = edits.stock !== undefined ? edits.stock : (v.stock ?? 0)
                          const currentWeight = edits.weight !== undefined ? edits.weight : (v.weight ?? 0)
                          const currentSku = edits.sku !== undefined ? edits.sku : (v.sku || '')
                          const isRowSaving = savingRowId === v._id
                          const isLive = v.isActive !== false
                          const isSelected = selectedIds.includes(v._id)
                          const thumb = v.images?.[0]?.url || product.images?.[0]?.url || product.images?.[0]

                          return (
                            <tr
                              key={v._id}
                              className={`transition-colors ${
                                isEdited
                                  ? 'bg-amber-50/40'
                                  : isSelected
                                  ? 'bg-indigo-50/35'
                                  : 'hover:bg-indigo-50/15'
                              }`}
                            >
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleRowSelection(v._id)}
                                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                />
                              </td>
                              <td className="py-3 px-2 text-slate-400 font-mono text-[11px]">
                                {idx + 1}
                              </td>

                              {/* Attributes & Image */}
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden flex items-center justify-center flex-shrink-0">
                                    {thumb ? (
                                      <img src={thumb} alt="" className="w-full h-full object-contain p-0.5" />
                                    ) : (
                                      <span className="text-slate-400 text-xs">📷</span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {Object.entries(vAttrs).map(([k, val]) => (
                                      <AttributeBadge key={k} attrKey={k} value={val} />
                                    ))}
                                    {Object.keys(vAttrs).length === 0 && (
                                      <span className="text-slate-400 italic text-xs">Standard Variant</span>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* Price Inline */}
                              <td className="py-3 px-3">
                                <input
                                  type="number"
                                  className={`w-full px-2.5 py-1.5 text-xs font-black rounded-lg border outline-none transition-all ${
                                    edits.price !== undefined
                                      ? 'border-amber-400 bg-amber-50 text-amber-900 focus:border-amber-500'
                                      : 'border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500'
                                  }`}
                                  value={currentPrice}
                                  onChange={e => handleInlineChange(v._id, 'price', e.target.value)}
                                />
                              </td>

                              {/* MRP Inline */}
                              <td className="py-3 px-3">
                                <input
                                  type="number"
                                  placeholder="Optional"
                                  className={`w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border outline-none transition-all ${
                                    edits.mrp !== undefined
                                      ? 'border-amber-400 bg-amber-50 text-amber-900 focus:border-amber-500'
                                      : 'border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500'
                                  }`}
                                  value={currentMrp}
                                  onChange={e => handleInlineChange(v._id, 'mrp', e.target.value)}
                                />
                              </td>

                              {/* Stock Inline */}
                              <td className="py-3 px-3">
                                <input
                                  type="number"
                                  className={`w-full px-2.5 py-1.5 text-xs font-black rounded-lg border outline-none transition-all ${
                                    edits.stock !== undefined
                                      ? 'border-amber-400 bg-amber-50 text-amber-900 focus:border-amber-500'
                                      : currentStock <= 5
                                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                                      : 'border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500'
                                  }`}
                                  value={currentStock}
                                  onChange={e => handleInlineChange(v._id, 'stock', e.target.value)}
                                />
                              </td>

                              {/* Weight Inline */}
                              <td className="py-3 px-3">
                                <input
                                  type="number"
                                  className={`w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border outline-none transition-all ${
                                    edits.weight !== undefined
                                      ? 'border-amber-400 bg-amber-50 text-amber-900 focus:border-amber-500'
                                      : 'border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500'
                                  }`}
                                  value={currentWeight}
                                  onChange={e => handleInlineChange(v._id, 'weight', e.target.value)}
                                />
                              </td>

                              {/* SKU Inline */}
                              <td className="py-3 px-3">
                                <input
                                  type="text"
                                  placeholder="SKU Code"
                                  className={`w-full px-2.5 py-1.5 text-xs font-mono font-bold rounded-lg border outline-none transition-all uppercase ${
                                    edits.sku !== undefined
                                      ? 'border-amber-400 bg-amber-50 text-amber-900 focus:border-amber-500'
                                      : 'border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-500'
                                  }`}
                                  value={currentSku}
                                  onChange={e => handleInlineChange(v._id, 'sku', e.target.value)}
                                />
                              </td>

                              {/* Status Toggle */}
                              <td className="py-3 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => toggleVariantStatus(v)}
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider transition-all ${
                                    isLive
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                      : 'bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200'
                                  }`}
                                  title="Click to toggle status"
                                >
                                  {isLive ? 'Live' : 'Hidden'}
                                </button>
                              </td>

                              {/* Actions */}
                              <td className="py-3 px-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  {isEdited && (
                                    <button
                                      type="button"
                                      disabled={isRowSaving}
                                      onClick={() => saveInlineVariant(v)}
                                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-black uppercase shadow-xs transition-all"
                                      title="Save row"
                                    >
                                      {isRowSaving ? '...' : 'Save'}
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => openEditVariantModal(v)}
                                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-indigo-600 transition-colors"
                                    title="Edit Attributes, Colors, Photos, Dimensions"
                                  >
                                    ✏️
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => openAddCustomModal(v)}
                                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-indigo-600 transition-colors"
                                    title="Duplicate Variant"
                                  >
                                    📋
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => setVariantToDelete(v)}
                                    className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
                                    title="Delete Variant"
                                  >
                                    🗑️
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* MOBILE CARDS VIEW */}
              <div className="lg:hidden space-y-3">
                {filteredVariants.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400">
                    <div className="text-2xl mb-1">🏷️</div>
                    <div className="font-bold text-slate-700 text-sm">No variants found</div>
                  </div>
                ) : (
                  filteredVariants.map(v => {
                    const vAttrs = getAttrMap(v)
                    const edits = inlineEdits[v._id] || {}
                    const isEdited = Object.keys(edits).length > 0
                    const currentPrice = edits.price !== undefined ? edits.price : (v.originalStorePrice ?? v.price ?? '')
                    const currentMrp = edits.mrp !== undefined ? edits.mrp : (v.mrp ?? '')
                    const currentStock = edits.stock !== undefined ? edits.stock : (v.stock ?? 0)
                    const currentSku = edits.sku !== undefined ? edits.sku : (v.sku || '')
                    const isRowSaving = savingRowId === v._id
                    const isLive = v.isActive !== false
                    const thumb = v.images?.[0]?.url || product.images?.[0]?.url || product.images?.[0]

                    return (
                      <div
                        key={v._id}
                        className={`bg-white rounded-2xl border p-4 shadow-xs space-y-3.5 transition-all ${
                          isEdited ? 'border-amber-300 ring-2 ring-amber-100' : 'border-slate-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(v._id)}
                              onChange={() => toggleRowSelection(v._id)}
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden flex items-center justify-center flex-shrink-0">
                              {thumb ? (
                                <img src={thumb} alt="" className="w-full h-full object-contain p-0.5" />
                              ) : (
                                <span className="text-slate-400 text-xs">📷</span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {Object.entries(vAttrs).map(([k, val]) => (
                                <AttributeBadge key={k} attrKey={k} value={val} />
                              ))}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleVariantStatus(v)}
                            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                              isLive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {isLive ? 'Live' : 'Hidden'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                              Price (₹)
                            </label>
                            <input
                              type="number"
                              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-black text-slate-900 outline-none focus:border-indigo-500"
                              value={currentPrice}
                              onChange={e => handleInlineChange(v._id, 'price', e.target.value)}
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                              MRP (₹)
                            </label>
                            <input
                              type="number"
                              placeholder="Optional"
                              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 outline-none focus:border-indigo-500"
                              value={currentMrp}
                              onChange={e => handleInlineChange(v._id, 'mrp', e.target.value)}
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                              Stock Units
                            </label>
                            <input
                              type="number"
                              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-black text-slate-900 outline-none focus:border-indigo-500"
                              value={currentStock}
                              onChange={e => handleInlineChange(v._id, 'stock', e.target.value)}
                            />
                          </div>

                          <div>
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                              SKU
                            </label>
                            <input
                              type="text"
                              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 outline-none focus:border-indigo-500 uppercase"
                              value={currentSku}
                              onChange={e => handleInlineChange(v._id, 'sku', e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditVariantModal(v)}
                              className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200"
                            >
                              Edit Details
                            </button>
                            <button
                              type="button"
                              onClick={() => openAddCustomModal(v)}
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100"
                            >
                              Clone
                            </button>
                            <button
                              type="button"
                              onClick={() => setVariantToDelete(v)}
                              className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-600 text-xs font-bold hover:bg-rose-100"
                            >
                              Delete
                            </button>
                          </div>

                          {isEdited && (
                            <button
                              type="button"
                              disabled={isRowSaving}
                              onClick={() => saveInlineVariant(v)}
                              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider shadow-xs"
                            >
                              {isRowSaving ? 'Saving...' : 'Save'}
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {/* ══════════════ TAB 2: OPTIONS & COMBINATIONS STUDIO ══════════════ */}
          {activeTab === 'options' && (
            <div className="space-y-6">
              {/* Option Presets Builder Card */}
              <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">Define Product Options & Custom Properties</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Add standard or custom options (Color, Size, Finish, Flavor, Edition, Capacity, etc.). Color options include a full hex & custom shade picker.
                    </p>
                  </div>
                  {savingOptions && (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-200">
                      <span className="w-2 h-2 rounded-full bg-indigo-600 animate-ping" />
                      Saving...
                    </div>
                  )}
                </div>

                {/* Common Presets Shortcuts */}
                <div className="space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                    Quick Option Presets:
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {PRESET_OPTIONS.map(preset => {
                      const alreadyAdded = options.some(o => o.name.toLowerCase() === preset.name.toLowerCase())
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => handleAddOption(preset.name)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                            alreadyAdded
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200/60'
                              : 'bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 shadow-2xs'
                          }`}
                        >
                          <span>{preset.icon}</span>
                          <span>{preset.name}</span>
                          {alreadyAdded && <span className="text-[10px] text-emerald-600">✓</span>}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Custom Option Name Input */}
                <div className="flex gap-2 max-w-lg pt-2 border-t border-slate-100">
                  <input
                    type="text"
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-900 outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder-slate-400"
                    placeholder="Enter custom option name (e.g. Border Style, Plug Type, Edition)..."
                    value={customOptionName}
                    onChange={e => setCustomOptionName(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleAddOption()
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddOption()}
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-all shadow-xs flex-shrink-0"
                  >
                    + Add Custom Option
                  </button>
                </div>
              </div>

              {/* Active Defined Options Cards */}
              <div className="space-y-4">
                {options.length > 0 ? (
                  options.map((opt, optIdx) => {
                    const preset = PRESET_OPTIONS.find(p => p.name.toLowerCase() === opt.name.toLowerCase())
                    const isColorOpt = isColorAttributeName(opt.name)
                    const colorDraft = colorDrafts[opt.name] || { name: '', hex: '#4F46E5' }
                    const isRenamingThis =
                      renamingOpt && renamingOpt.oldName.toLowerCase() === opt.name.toLowerCase()

                    const unusedSuggestions = preset
                      ? preset.suggestions.filter(s => !opt.values.some(v => v.toLowerCase() === s.toLowerCase()))
                      : []

                    return (
                      <div key={opt.name} className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                          <div className="flex items-center gap-2.5">
                            {preset?.icon && <span className="text-base">{preset.icon}</span>}
                            {isRenamingThis ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={renamingOpt.newName}
                                  onChange={e => setRenamingOpt(prev => ({ ...prev, newName: e.target.value }))}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault()
                                      handleConfirmRenameOption()
                                    } else if (e.key === 'Escape') {
                                      setRenamingOpt(null)
                                    }
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-indigo-400 text-xs font-black text-slate-900 outline-none"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={handleConfirmRenameOption}
                                  className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRenamingOpt(null)}
                                  className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <>
                                <span className="text-sm font-black text-slate-900 uppercase tracking-wide">
                                  {opt.name}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setRenamingOpt({ oldName: opt.name, newName: opt.name })}
                                  className="text-xs text-slate-400 hover:text-indigo-600 px-1.5 py-0.5 rounded hover:bg-slate-100"
                                  title="Rename option"
                                >
                                  ✏️
                                </button>
                              </>
                            )}

                            <span className="text-xs text-slate-400 font-bold bg-slate-100 px-2 py-0.5 rounded-md">
                              {opt.values.length} {opt.values.length === 1 ? 'value' : 'values'}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={optIdx === 0}
                              onClick={() => handleMoveOption(optIdx, -1)}
                              className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                              title="Move up"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={optIdx === options.length - 1}
                              onClick={() => handleMoveOption(optIdx, 1)}
                              className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                              title="Move down"
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveOption(opt.name)}
                              className="text-xs font-bold text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-3 py-1.5 rounded-lg transition-colors"
                            >
                              Remove Option
                            </button>
                          </div>
                        </div>

                        {/* Value Tags Container */}
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center gap-2">
                            {opt.values.map(val => {
                              const colorMeta = isColorOpt ? parseColorValue(val) : null
                              return (
                                <span
                                  key={val}
                                  className="inline-flex items-center gap-2 px-3 py-1.5 bg-indigo-50 border border-indigo-200/80 rounded-xl text-xs font-black text-indigo-900 shadow-2xs group hover:border-indigo-300"
                                  title={val}
                                >
                                  {colorMeta && (
                                    <span
                                      className="w-3.5 h-3.5 rounded-full border border-slate-400/50 shadow-2xs flex-shrink-0"
                                      style={{ background: colorMeta.cssBackground }}
                                    />
                                  )}
                                  <span>{colorMeta ? colorMeta.label : val}</span>
                                  {colorMeta?.hasExplicitHex && (
                                    <span className="text-[10px] font-mono text-indigo-500 font-semibold">
                                      {colorMeta.hex}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveValueFromOption(opt.name, val)}
                                    className="text-indigo-400 hover:text-rose-600 font-bold ml-0.5 transition-colors"
                                    title="Remove value"
                                  >
                                    ✕
                                  </button>
                                </span>
                              )
                            })}

                            {/* Generic Tag Input (fixed opt.name bug!) */}
                            {!isColorOpt && (
                              <div className="inline-flex items-center gap-1.5">
                                <input
                                  type="text"
                                  className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all w-60 placeholder-slate-400"
                                  placeholder="Type value & press Enter or Comma (,)..."
                                  value={tagInputs[opt.name] || ''}
                                  onChange={e => {
                                    const text = e.target.value
                                    if (text.includes(',')) {
                                      handleAddValueToOption(opt.name, text)
                                    } else {
                                      setTagInputs(prev => ({ ...prev, [opt.name]: text }))
                                    }
                                  }}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault()
                                      handleAddValueToOption(opt.name, tagInputs[opt.name])
                                    }
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddValueToOption(opt.name, tagInputs[opt.name])}
                                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-all"
                                >
                                  + Add Value
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Custom Color Studio Box (when option is Color / Finish / Shade) */}
                          {isColorOpt && (
                            <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-3.5 space-y-3">
                              <div className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                                🎨 Custom Color & Shade Studio
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                {/* Visual Color Picker */}
                                <label
                                  className="relative w-10 h-9 rounded-xl border border-slate-300 overflow-hidden cursor-pointer shadow-xs flex-shrink-0"
                                  title="Choose custom color"
                                  style={{ backgroundColor: colorDraft.hex }}
                                >
                                  <input
                                    type="color"
                                    value={colorDraft.hex}
                                    onChange={e => {
                                      const hex = e.target.value.toUpperCase()
                                      setColorDrafts(prev => ({
                                        ...prev,
                                        [opt.name]: { ...(prev[opt.name] || { name: '' }), hex }
                                      }))
                                    }}
                                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                                  />
                                </label>

                                <input
                                  type="text"
                                  placeholder="#HEX"
                                  value={colorDraft.hex}
                                  onChange={e => {
                                    const hex = e.target.value.toUpperCase()
                                    setColorDrafts(prev => ({
                                      ...prev,
                                      [opt.name]: { ...(prev[opt.name] || { name: '' }), hex }
                                    }))
                                  }}
                                  className="w-24 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-800 outline-none focus:border-indigo-500"
                                />

                                <input
                                  type="text"
                                  placeholder="Color name (e.g. Sambalpuri Crimson, Rose Gold, Red & Gold)"
                                  value={colorDraft.name}
                                  onChange={e => {
                                    const name = e.target.value
                                    setColorDrafts(prev => ({
                                      ...prev,
                                      [opt.name]: { ...(prev[opt.name] || { hex: '#4F46E5' }), name }
                                    }))
                                  }}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault()
                                      handleAddCustomColorToOption(opt.name)
                                    }
                                  }}
                                  className="flex-1 min-w-[200px] bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
                                />

                                <button
                                  type="button"
                                  onClick={() => handleAddCustomColorToOption(opt.name)}
                                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-xs transition-all flex-shrink-0"
                                >
                                  + Add Custom Color
                                </button>
                              </div>

                              {/* Also support comma-separated bulk color input */}
                              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/60">
                                <input
                                  type="text"
                                  className="flex-1 min-w-[220px] bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500"
                                  placeholder="Or type/paste multiple colors (e.g. Red, Navy Blue, Red & Gold, Multi Color)..."
                                  value={tagInputs[opt.name] || ''}
                                  onChange={e => {
                                    const text = e.target.value
                                    if (text.includes(',')) {
                                      handleAddValueToOption(opt.name, text)
                                    } else {
                                      setTagInputs(prev => ({ ...prev, [opt.name]: text }))
                                    }
                                  }}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault()
                                      handleAddValueToOption(opt.name, tagInputs[opt.name])
                                    }
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddValueToOption(opt.name, tagInputs[opt.name])}
                                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs"
                                >
                                  + Quick Add
                                </button>
                              </div>

                              {/* Visual Swatch Palette */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-bold uppercase text-slate-400 mr-1">
                                  Palette:
                                </span>
                                {PRESET_COLOR_SWATCHES.filter(
                                  sw => !opt.values.some(v => formatColorDisplayName(v).toLowerCase() === sw.name.toLowerCase())
                                ).map(sw => (
                                  <button
                                    key={sw.name}
                                    type="button"
                                    onClick={() => handleAddValueToOption(opt.name, sw.name)}
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-[11px] font-bold text-slate-700 transition-colors"
                                  >
                                    <span
                                      className="w-3 h-3 rounded-full border border-slate-300 flex-shrink-0"
                                      style={{ backgroundColor: sw.hex }}
                                    />
                                    <span>{sw.name}</span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Suggested Value Chips for non-color options */}
                          {!isColorOpt && unusedSuggestions.length > 0 && (
                            <div className="pt-1 flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="text-[10px] font-bold uppercase text-slate-400 mr-1">Suggestions:</span>
                              {unusedSuggestions.slice(0, 10).map(sug => (
                                <button
                                  key={sug}
                                  type="button"
                                  onClick={() => handleAddValueToOption(opt.name, sug)}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 text-[11px] font-bold border border-slate-200 transition-colors"
                                >
                                  + {sug}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <div className="bg-white rounded-3xl border border-slate-200/90 p-8 text-center text-slate-400 text-xs font-medium">
                    No options defined yet. Click any preset shortcut above or enter a custom option name to start.
                  </div>
                )}
              </div>

              {/* Combinations Matrix Calculator Card */}
              {options.filter(o => o.values && o.values.length > 0).length > 0 && (
                <div className="bg-white border-2 border-indigo-100 rounded-3xl p-6 shadow-sm space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase tracking-wider border border-indigo-200">
                        Matrix Studio
                      </div>
                      <h3 className="text-lg font-black text-slate-900 mt-1">
                        {options.filter(o => o.values.length > 0).map(o => `${o.values.length} ${o.name}`).join(' × ')} = {missingCombinations.length + variants.length} Total Variations
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <strong className="text-emerald-600 font-bold">{variants.length} active</strong> in catalog ·{' '}
                        <strong className="text-amber-600 font-bold">{missingCombinations.length} ready to generate</strong>
                      </p>
                    </div>

                    {missingCombinations.length > 0 && (
                      <button
                        type="button"
                        disabled={isGenerating}
                        onClick={handleGenerateAllCombinations}
                        className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 flex-shrink-0"
                      >
                        <span>{isGenerating ? '⚡ Generating...' : `⚡ Generate All ${missingCombinations.length} Variants`}</span>
                      </button>
                    )}
                  </div>

                  {/* Generation Defaults Settings Bar */}
                  {missingCombinations.length > 0 && (
                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2.5">
                      <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Defaults for Generated Variants:
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">Selling Price (₹)</label>
                          <input
                            type="number"
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-800"
                            value={genPrice}
                            onChange={e => setGenPrice(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">MRP (₹, Optional)</label>
                          <input
                            type="number"
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-800"
                            value={genMrp}
                            onChange={e => setGenMrp(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">Initial Stock</label>
                          <input
                            type="number"
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-800"
                            value={genStock}
                            onChange={e => setGenStock(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">Weight (g)</label>
                          <input
                            type="number"
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-800"
                            value={genWeight}
                            onChange={e => setGenWeight(e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">SKU Prefix</label>
                          <input
                            type="text"
                            className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg font-mono font-bold text-slate-800 uppercase"
                            value={genSkuPrefix}
                            onChange={e => setGenSkuPrefix(e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Individual Missing Combinations Chips */}
                  {missingCombinations.length > 0 ? (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <span className="text-[11px] font-bold text-slate-500 block">
                        Click any combination chip below to create it individually:
                      </span>
                      <div className="flex flex-wrap gap-2 max-h-52 overflow-y-auto pr-1">
                        {missingCombinations.map((combo, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleAddSingleCombination(combo)}
                            className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-slate-700 hover:text-indigo-800 text-xs font-bold transition flex items-center gap-1.5 shadow-2xs"
                          >
                            <span className="text-indigo-600 font-extrabold">+</span>
                            <span>{Object.values(combo).map(formatColorDisplayName).join(' / ')}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-xs text-emerald-700 font-bold">
                      <span>✓ All possible combinations are already generated and active in your catalog!</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* ─── MODAL: FULL EDIT VARIANT DETAILS ─── */}
      {editingVariant && (
        <div
          className="fixed inset-0 bg-slate-900/70 flex items-center justify-center z-[70] backdrop-blur-md p-4 overflow-y-auto"
          onMouseDown={(e) => { editBackdropDownRef.current = e.target === e.currentTarget }}
          onClick={(e) => {
            if (editBackdropDownRef.current && e.target === e.currentTarget) setEditingVariant(null)
            editBackdropDownRef.current = false
          }}
        >
          <form
            onSubmit={handleUpdateVariantModal}
            onClick={e => e.stopPropagation()}
            className="bg-white rounded-3xl p-6 sm:p-7 w-full max-w-2xl shadow-2xl space-y-5 my-auto border border-slate-100 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-base font-extrabold text-slate-900">Edit Variant Details</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Edit custom colors, attributes, dimensions, pricing, and photos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingVariant(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Dynamic Editable Attributes */}
            <VariantAttributeEditor
              attrRows={editAttrRows}
              onChangeRows={setEditAttrRows}
              options={options}
              syncToOptions={editSyncToOptions}
              setSyncToOptions={setEditSyncToOptions}
            />

            {/* Pricing, Stock, SKU */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Selling Price (₹)*</label>
                <input
                  type="number"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={editingVariant.price}
                  onChange={e => setEditingVariant(prev => ({ ...prev, price: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">MRP (₹, Optional)</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={editingVariant.mrp}
                  onChange={e => setEditingVariant(prev => ({ ...prev, mrp: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Stock Inventory*</label>
                <input
                  type="number"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={editingVariant.stock}
                  onChange={e => setEditingVariant(prev => ({ ...prev, stock: e.target.value }))}
                />
              </div>

              <div className="col-span-2">
                <label className="text-[11px] font-bold text-slate-700 block mb-1">SKU</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase font-bold"
                    value={editingVariant.sku}
                    onChange={e => setEditingVariant(prev => ({ ...prev, sku: e.target.value }))}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const auto = buildCleanSku(genSkuPrefix, rowsToAttrsObj(editAttrRows))
                      setEditingVariant(prev => ({ ...prev, sku: auto }))
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex-shrink-0"
                  >
                    Auto
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Status</label>
                <button
                  type="button"
                  onClick={() => setEditingVariant(prev => ({ ...prev, isActive: !prev.isActive }))}
                  className={`w-full px-3 py-2 rounded-xl font-bold border text-xs ${
                    editingVariant.isActive
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {editingVariant.isActive ? '● Live' : '○ Hidden'}
                </button>
              </div>
            </div>

            {/* Shipping Dimensions */}
            <div className="grid grid-cols-4 gap-2.5 text-xs">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">Weight (g)</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={editingVariant.weight}
                  onChange={e => setEditingVariant(prev => ({ ...prev, weight: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">Length (cm)</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={editingVariant.length}
                  onChange={e => setEditingVariant(prev => ({ ...prev, length: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">Width (cm)</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={editingVariant.width}
                  onChange={e => setEditingVariant(prev => ({ ...prev, width: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">Height (cm)</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={editingVariant.height}
                  onChange={e => setEditingVariant(prev => ({ ...prev, height: e.target.value }))}
                />
              </div>
            </div>

            {/* Photos for this variant */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-slate-700">Variant Specific Photos</label>
                <div className="flex items-center gap-2">
                  {product?.images?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const mainUrls = product.images.map(i => (typeof i === 'string' ? i : i.url)).filter(Boolean)
                        setEditingVariant(prev => ({
                          ...prev,
                          imageUrls: [...new Set([...(prev.imageUrls || []), ...mainUrls])]
                        }))
                      }}
                      className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                    >
                      + Copy Main Photos
                    </button>
                  )}
                  {(editingVariant.imageUrls || []).length > 0 && (
                    <button
                      type="button"
                      onClick={handleApplyPhotosToSameColor}
                      className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200"
                    >
                      Apply to Same Color
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                {(editingVariant.imageUrls || []).map((url, i) => (
                  <div key={`${url}_${i}`} className="relative w-16 h-16 rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                    <img src={url} alt="" className="w-full h-full object-contain p-1" />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingVariant(prev => ({
                          ...prev,
                          imageUrls: prev.imageUrls.filter((_, idx) => idx !== i)
                        }))
                      }
                      className="absolute top-1 right-1 w-5 h-5 bg-rose-600 text-white rounded-full flex items-center justify-center text-[10px] font-bold"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <ImageUpload
                  onUploaded={url =>
                    setEditingVariant(prev => ({
                      ...prev,
                      imageUrls: [...(prev.imageUrls || []), url]
                    }))
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingVariant(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-sm"
              >
                Save Details
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: ADD CUSTOM SINGLE VARIANT ─── */}
      {showAddModal && (
        <div
          className="fixed inset-0 bg-slate-900/70 flex items-center justify-center z-[70] backdrop-blur-md p-4 overflow-y-auto"
          onMouseDown={(e) => { addBackdropDownRef.current = e.target === e.currentTarget }}
          onClick={(e) => {
            if (addBackdropDownRef.current && e.target === e.currentTarget) setShowAddModal(false)
            addBackdropDownRef.current = false
          }}
        >
          <form
            onSubmit={handleCreateSingleVariant}
            onClick={e => e.stopPropagation()}
            className="bg-white rounded-3xl p-6 sm:p-7 w-full max-w-2xl shadow-2xl space-y-5 my-auto border border-slate-100 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-base font-extrabold text-slate-900">Add Custom Variant</h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  Create any bespoke variation with custom colors, properties, photos, and pricing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Dynamic Custom Attributes Editor */}
            <VariantAttributeEditor
              attrRows={newAttrRows}
              onChangeRows={setNewAttrRows}
              options={options}
              syncToOptions={addSyncToOptions}
              setSyncToOptions={setAddSyncToOptions}
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2 border-t border-slate-100">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Selling Price (₹)*</label>
                <input
                  type="number"
                  required
                  placeholder={String(product.originalStorePrice ?? product.price ?? '')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                  value={newVariantData.price}
                  onChange={e => setNewVariantData(prev => ({ ...prev, price: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">MRP (₹, Optional)</label>
                <input
                  type="number"
                  placeholder={String(product.mrp || '')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                  value={newVariantData.mrp}
                  onChange={e => setNewVariantData(prev => ({ ...prev, mrp: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">Stock Units*</label>
                <input
                  type="number"
                  required
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                  value={newVariantData.stock}
                  onChange={e => setNewVariantData(prev => ({ ...prev, stock: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">SKU (Optional)</label>
                <input
                  type="text"
                  placeholder="Auto if empty"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase font-bold text-slate-900"
                  value={newVariantData.sku}
                  onChange={e => setNewVariantData(prev => ({ ...prev, sku: e.target.value }))}
                />
              </div>
            </div>

            {/* Shipping Dimensions */}
            <div className="grid grid-cols-4 gap-2.5 text-xs">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">Weight (g)</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={newVariantData.weight}
                  onChange={e => setNewVariantData(prev => ({ ...prev, weight: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">Length (cm)</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={newVariantData.length}
                  onChange={e => setNewVariantData(prev => ({ ...prev, length: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">Width (cm)</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={newVariantData.width}
                  onChange={e => setNewVariantData(prev => ({ ...prev, width: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">Height (cm)</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  value={newVariantData.height}
                  onChange={e => setNewVariantData(prev => ({ ...prev, height: e.target.value }))}
                />
              </div>
            </div>

            {/* Photos for New Custom Variant */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-700">Variant Photos</label>
                {product?.images?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const mainUrls = product.images.map(i => (typeof i === 'string' ? i : i.url)).filter(Boolean)
                      setNewVariantData(prev => ({
                        ...prev,
                        images: [...new Set([...(prev.images || []), ...mainUrls])]
                      }))
                    }}
                    className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                  >
                    + Copy Main Photos
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                {(newVariantData.images || []).map((url, i) => (
                  <div key={`${url}_${i}`} className="relative w-16 h-16 rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                    <img src={url} alt="" className="w-full h-full object-contain p-1" />
                    <button
                      type="button"
                      onClick={() =>
                        setNewVariantData(prev => ({
                          ...prev,
                          images: prev.images.filter((_, idx) => idx !== i)
                        }))
                      }
                      className="absolute top-1 right-1 w-5 h-5 bg-rose-600 text-white rounded-full flex items-center justify-center text-[10px] font-bold"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <ImageUpload
                  onUploaded={url =>
                    setNewVariantData(prev => ({
                      ...prev,
                      images: [...(prev.images || []), url]
                    }))
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider shadow-sm"
              >
                Create Custom Variant
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── MODAL: DELETE CONFIRMATION WITH PASSWORD ─── */}
      <ConfirmModal
        open={!!variantToDelete}
        title="Delete Product Variant"
        message={
          variantToDelete
            ? `Are you sure you want to permanently delete this variant (${
                Object.values(getAttrMap(variantToDelete)).map(formatColorDisplayName).join(' / ') || variantToDelete.sku
              })? This cannot be undone.`
            : ''
        }
        confirmText="Delete Variant"
        requirePassword={true}
        onConfirm={confirmDeleteVariant}
        onCancel={() => setVariantToDelete(null)}
      />
    </div>
  )
}
