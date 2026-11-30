import React, { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useWishlist } from '../../lib/WishlistContext'
import { useCart } from '../../lib/CartContext'
import { getImageUrl } from '../../lib/cloudinary'

export default function Wishlist() {
  const { wishlist, removeFromWishlist } = useWishlist()
  const { addToCart } = useCart()

  const displayItems = useMemo(() => {
    return (Array.isArray(wishlist) ? wishlist : [])
      .map(item => {
        if (!item || typeof item !== 'object') return null
        if ('product' in item) return item.product
        return item
      })
      .filter(p => Boolean(p && typeof p === 'object' && (p._id || p.id) && p.name && p.isActive !== false))
  }, [wishlist])

  const getMinPrice = (product) => {
    const safeNumber = (val) => {
      const num = Number(val);
      return isNaN(num) || !isFinite(num) ? 0 : num;
    };
    const storePercentage = safeNumber(product?.store?.storePercentage ?? 0);
    const getFinalPrice = (base) => Math.round(safeNumber(base) * (1 + storePercentage / 100));

    if (!Array.isArray(product.variants) || product.variants.length === 0) {
      return getFinalPrice(product.originalStorePrice ?? product.price ?? 0);
    }
    const activeVariants = product.variants.filter(v => v.isActive !== false);
    if (activeVariants.length === 0) {
      return getFinalPrice(product.originalStorePrice ?? product.price ?? 0);
    }
    const variantFinalPrices = activeVariants.map(v => ({
      variant: v,
      finalPrice: getFinalPrice(v.originalStorePrice ?? v.price ?? 0)
    })).filter(vp => vp.finalPrice > 0);

    if (variantFinalPrices.length === 0) {
      return getFinalPrice(product.originalStorePrice ?? product.price ?? 0);
    }
    return Math.round(Math.min(...variantFinalPrices.map(vp => vp.finalPrice)));
  }

  const getDisplayMrp = (product, minPrice) => {
    const safeNumber = (val) => {
      const num = Number(val);
      return isNaN(num) || !isFinite(num) ? 0 : num;
    };
    const storePercentage = safeNumber(product?.store?.storePercentage ?? 0);
    const getFinalPrice = (base) => Math.round(safeNumber(base) * (1 + storePercentage / 100));

    if (!Array.isArray(product.variants) || product.variants.length === 0) {
      return safeNumber(product.mrp) > 0 ? getFinalPrice(product.mrp) : (safeNumber(product.price) > 0 ? getFinalPrice(product.price) : minPrice);
    }
    const activeVariants = product.variants.filter(v => v.isActive !== false);
    if (activeVariants.length === 0) {
      return safeNumber(product.mrp) > 0 ? getFinalPrice(product.mrp) : (safeNumber(product.price) > 0 ? getFinalPrice(product.price) : minPrice);
    }
    const variantWithMrp = activeVariants.find(v => v.mrp != null && safeNumber(v.mrp) > 0);
    if (variantWithMrp) return getFinalPrice(variantWithMrp.mrp);
    return safeNumber(product.mrp) > 0 ? getFinalPrice(product.mrp) : (safeNumber(product.price) > 0 ? getFinalPrice(product.price) : minPrice);
  }

  if (displayItems.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center">
        <div className="mb-8 text-8xl">❤️</div>
        <h1 className="text-3xl font-black text-gray-900 mb-4">Your Wishlist is Empty</h1>
        <p className="text-gray-500 mb-8">Save products you love for later. Start exploring now!</p>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-sm font-black uppercase tracking-widest shadow-lg shadow-blue-200 hover:shadow-xl transition-all active:scale-95"
        >
          Browse Products
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <div className="mb-10">
        <h1 className="text-3xl font-black text-gray-900 mb-2">My Wishlist</h1>
        <p className="text-gray-500">You have {displayItems.length} saved item{displayItems.length !== 1 ? 's' : ''}.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {displayItems.map((product, idx) => {
          const productId = product._id || product.id
          const imageUrl = product.images?.[0]?.url ? getImageUrl(product.images[0].url, 400) : product.images?.[0] ? getImageUrl(product.images[0], 400) : 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=400&q=80'
          
          const minPrice = getMinPrice(product)
          const displayMrp = getDisplayMrp(product, minPrice)
          const discount = displayMrp > minPrice ? Math.round(((displayMrp - minPrice) / displayMrp) * 100) : 0

          return (
            <div key={idx} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all overflow-hidden">
              <div className="relative aspect-square">
                <Link to={`/products/${productId}`}>
                  <img
                    src={imageUrl}
                    alt={product.name || 'Product'}
                    className="h-full w-full object-contain p-4"
                  />
                </Link>
                {discount > 0 && (
                  <div className="absolute top-3 left-3 px-2 py-1 rounded-md bg-indigo-600 text-white text-[10px] font-black uppercase tracking-wider">
                    {discount}% OFF
                  </div>
                )}
                <button
                  onClick={() => removeFromWishlist(productId)}
                  className="absolute top-3 right-3 h-9 w-9 flex items-center justify-center bg-white/90 backdrop-blur-sm rounded-full shadow-sm hover:bg-red-50 hover:text-red-600 transition-colors"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path d="M18 6L6 18M6 6l12 12" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
              <div className="p-5">
                <Link to={`/products/${productId}`} className="block mb-2">
                  <h3 className="font-bold text-gray-900 line-clamp-2 leading-snug text-sm">{product.name}</h3>
                </Link>
                <div className="mb-4 flex items-center gap-2 flex-wrap">
                  <span className="text-xl font-black text-gray-900">₹{minPrice.toLocaleString()}</span>
                  {displayMrp > minPrice && (
                    <span className="text-sm text-gray-400 line-through">₹{displayMrp.toLocaleString()}</span>
                  )}
                </div>
                <button
                  onClick={() => addToCart(product)}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black text-sm uppercase tracking-widest shadow-md hover:shadow-lg transition-all active:scale-95"
                >
                  Add to Cart
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
