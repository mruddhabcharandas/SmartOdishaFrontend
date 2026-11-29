import React, { useEffect, useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CONFIG } from '../../shared/lib/config.js'
import { setSEO, injectJsonLd } from '../../shared/lib/seo.js'
import api from '../../lib/api'
import { getImageUrl } from '../../lib/cloudinary'
import { useAuth } from '../../lib/AuthContext'
import ProductCard from '../../components/ProductCard'

export default function Home() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [offers, setOffers] = useState([])
  const [stores, setStores] = useState([])
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [heroSlides, setHeroSlides] = useState([])
  const [publicSettings, setPublicSettings] = useState(null)

  const [loadingProducts, setLoadingProducts] = useState(true)
  const [loadingSlides, setLoadingSlides] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0)
  const [isSliderPaused, setIsSliderPaused] = useState(false)

  useEffect(() => {
    setSEO(
      'SmartOdisha | Curated Local Shopping Across Odisha',
      'Shop genuine electronics, fashion, lifestyle, and daily essentials from verified local stores across Odisha with fast delivery and transparent pricing.'
    )
    injectJsonLd({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: CONFIG.BRAND_NAME || 'SmartOdisha',
      url: typeof window !== 'undefined' ? window.location.origin : 'https://smartodisha.in',
      potentialAction: {
        '@type': 'SearchAction',
        target:
          (typeof window !== 'undefined' ? window.location.origin : 'https://smartodisha.in') +
          '/products?q={search_term_string}',
        'query-input': 'required name=search_term_string'
      }
    })

    let cancelled = false

    api
      .get('/api/offers?activeOnly=true')
      .then(({ data }) => {
        if (!cancelled) setOffers(Array.isArray(data) ? data : [])
      })
      .catch(() => {
        if (!cancelled) setOffers([])
      })

    api
      .get('/api/public/stores')
      .then(({ data }) => {
        if (!cancelled) {
          const list = Array.isArray(data) ? data : []
          const popular = list.filter((store) => store.isPopular)
          setStores(popular.length > 0 ? popular : list.slice(0, 6))
        }
      })
      .catch(() => {
        if (!cancelled) setStores([])
      })

    api
      .get('/api/public/categories')
      .then(({ data }) => {
        if (!cancelled) setCategories(Array.isArray(data) ? data : [])
      })
      .catch(() => {
        if (!cancelled) setCategories([])
      })

    api
      .get('/api/products?limit=8')
      .then(({ data }) => {
        if (!cancelled) setProducts(Array.isArray(data?.items) ? data.items : [])
      })
      .catch(() => {
        if (!cancelled) setProducts([])
      })
      .finally(() => {
        if (!cancelled) setLoadingProducts(false)
      })

    api
      .get('/api/public/hero-slides')
      .then(({ data }) => {
        if (!cancelled) setHeroSlides(Array.isArray(data) ? data : [])
      })
      .catch(() => {
        if (!cancelled) setHeroSlides([])
      })
      .finally(() => {
        if (!cancelled) setLoadingSlides(false)
      })

    api
      .get('/api/public/settings')
      .then(({ data }) => {
        if (!cancelled && data && typeof data === 'object') setPublicSettings(data)
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (heroSlides.length <= 1 || isSliderPaused) return
    const timer = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % heroSlides.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [heroSlides.length, isSliderPaused])

  const freeDeliveryAbove = useMemo(() => {
    const val = Number(publicSettings?.freeDeliveryAbove)
    return Number.isFinite(val) && val > 0 ? val : 499
  }, [publicSettings])

  const codAdvancePercent = useMemo(() => {
    const val = Number(publicSettings?.codAdvancePercent)
    return Number.isFinite(val) && val >= 0 ? val : 10
  }, [publicSettings])

  const supportEmail = useMemo(() => {
    return String(publicSettings?.supportEmail || CONFIG.SUPPORT_EMAIL || '').trim()
  }, [publicSettings])

  const rawSupportPhone = useMemo(() => {
    return String(publicSettings?.supportPhone || CONFIG.SUPPORT_WHATSAPP || '').trim()
  }, [publicSettings])

  const whatsappNumber = useMemo(() => {
    const digits = rawSupportPhone.replace(/\D/g, '')
    if (!digits) return ''
    return digits.length === 10 ? `91${digits}` : digits
  }, [rawSupportPhone])

  const featuredProducts = useMemo(() => products.slice(0, 8), [products])
  const visibleCategories = useMemo(() => categories.slice(0, 10), [categories])
  const visibleOffers = useMemo(() => offers.slice(0, 4), [offers])
  const visibleStores = useMemo(() => stores.slice(0, 6), [stores])

  const activeSlide = heroSlides[currentSlideIndex] || null

  const handleSearch = (e) => {
    e.preventDefault()
    const trimmed = searchQuery.trim()
    if (trimmed) {
      navigate(`/products?q=${encodeURIComponent(trimmed)}`)
    } else {
      navigate('/products')
    }
  }

  const nextSlide = () => {
    if (heroSlides.length <= 1) return
    setCurrentSlideIndex((prev) => (prev + 1) % heroSlides.length)
  }

  const prevSlide = () => {
    if (heroSlides.length <= 1) return
    setCurrentSlideIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length)
  }

  const marqueeItems = [
    `Free delivery on orders ₹${freeDeliveryAbove.toLocaleString('en-IN')}+`,
    'Verified Odisha local sellers',
    '7-day transparent return protection',
    `Flexible UPI, Cards & ${codAdvancePercent}% Advance COD`,
    'Real-time courier & order tracking'
  ]

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <style>{`
        @keyframes so-marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .so-marquee-track {
          display: flex;
          width: max-content;
          animation: so-marquee 34s linear infinite;
        }
        .so-marquee-track:hover {
          animation-play-state: paused;
        }
        .so-hero-grid-bg {
          background-image:
            linear-gradient(to right, rgba(255, 255, 255, 0.04) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.04) 1px, transparent 1px);
          background-size: 36px 36px;
        }
        .so-no-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .so-no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      {/* Top Storefront Notice Strip */}
      <div className="bg-slate-950 text-slate-300 border-b border-slate-800/80 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
            <p className="truncate font-medium">
              Free delivery on orders above{' '}
              <span className="text-white font-semibold">
                ₹{freeDeliveryAbove.toLocaleString('en-IN')}
              </span>{' '}
              across Odisha
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] sm:text-xs font-medium shrink-0">
            <Link to="/orders" className="hover:text-white transition-colors">
              Track Order
            </Link>
            <span className="text-slate-700">|</span>
            <Link to="/about" className="hover:text-white transition-colors hidden sm:inline">
              How It Works
            </Link>
            {whatsappNumber && (
              <>
                <span className="text-slate-700 hidden sm:inline">|</span>
                <a
                  href={`https://wa.me/${whatsappNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-400 hover:text-emerald-300 transition-colors font-semibold"
                >
                  WhatsApp Support
                </a>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Editorial Split Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white">
        <div className="absolute inset-0 so-hero-grid-bg pointer-events-none" />
        <div className="absolute -top-28 -right-24 w-96 h-96 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -left-24 w-80 h-80 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-14 sm:pb-20 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Hero Copy & Search */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm text-xs font-semibold text-blue-100">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                Odisha&apos;s Curated Multi-Seller Marketplace
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.12] text-white">
                Authentic Products From{' '}
                <span className="bg-gradient-to-r from-blue-300 via-indigo-200 to-amber-200 bg-clip-text text-transparent">
                  Odisha&apos;s Trusted Local Stores
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                Discover handpicked electronics, fashion, home essentials, and regional favorites
                sourced directly from verified sellers—backed by secure payments, courier tracking,
                and transparent pricing.
              </p>

              {/* Integrated Hero Search */}
              <form
                onSubmit={handleSearch}
                className="flex flex-col sm:flex-row gap-2.5 max-w-xl bg-white/10 p-2 rounded-2xl border border-white/15 backdrop-blur-md shadow-2xl shadow-slate-950/40"
              >
                <div className="relative flex-1 flex items-center">
                  <svg
                    className="w-5 h-5 text-slate-300 ml-3 shrink-0 pointer-events-none"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" strokeLinecap="round" />
                  </svg>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search mobiles, sarees, home essentials, stores..."
                    aria-label="Search products"
                    className="w-full bg-transparent text-white placeholder-slate-400 text-sm px-3 py-2.5 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold shadow-lg shadow-blue-900/40 transition-all cursor-pointer shrink-0"
                >
                  Search
                </button>
              </form>

              {/* Action Row */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-slate-950 hover:bg-slate-100 text-sm font-bold shadow-lg transition-all"
                >
                  Explore Catalogue
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path d="M5 12h14M13 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>

                {user ? (
                  <Link
                    to="/orders"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-semibold transition-all"
                  >
                    My Orders
                  </Link>
                ) : (
                  <Link
                    to="/business/request"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-semibold transition-all"
                  >
                    Sell on SmartOdisha
                  </Link>
                )}
              </div>

              {/* Quick Category Links in Hero */}
              {visibleCategories.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mr-1">
                    Popular:
                  </span>
                  {visibleCategories.slice(0, 5).map((cat) => (
                    <Link
                      key={cat._id}
                      to={`/products?category=${encodeURIComponent(cat._id)}`}
                      className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-medium text-slate-200 hover:text-white transition-colors"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Hero Showcase Carousel / Editorial Frame */}
            <div className="lg:col-span-5">
              <div
                className="relative rounded-2xl overflow-hidden border border-white/15 bg-slate-900/70 backdrop-blur-md shadow-2xl shadow-slate-950/60 aspect-[16/11] sm:aspect-[16/10] lg:aspect-[4/3]"
                onMouseEnter={() => setIsSliderPaused(true)}
                onMouseLeave={() => setIsSliderPaused(false)}
              >
                {loadingSlides ? (
                  <div className="w-full h-full animate-pulse bg-gradient-to-br from-slate-800 via-slate-900 to-indigo-950 flex flex-col justify-end p-6">
                    <div className="h-4 w-28 bg-white/10 rounded mb-3" />
                    <div className="h-6 w-3/4 bg-white/10 rounded" />
                  </div>
                ) : activeSlide ? (
                  <>
                    <img
                      src={getImageUrl(activeSlide.image)}
                      alt={activeSlide.title || 'SmartOdisha Featured Showcase'}
                      className="w-full h-full object-cover transition-opacity duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />

                    <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-amber-300 mb-1">
                          Featured Highlight
                        </span>
                        {activeSlide.title && (
                          <h2 className="text-base sm:text-lg font-bold text-white line-clamp-2">
                            {activeSlide.title}
                          </h2>
                        )}
                      </div>
                      {activeSlide.link && (
                        <Link
                          to={activeSlide.link.startsWith('/') ? activeSlide.link : '/products'}
                          className="px-3.5 py-2 rounded-lg bg-white text-slate-950 text-xs font-bold hover:bg-slate-100 transition-colors shrink-0"
                        >
                          Shop Now
                        </Link>
                      )}
                    </div>

                    {heroSlides.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={prevSlide}
                          aria-label="Previous slide"
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/60 hover:bg-slate-950/85 border border-white/15 text-white flex items-center justify-center backdrop-blur-sm transition-all cursor-pointer"
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={nextSlide}
                          aria-label="Next slide"
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/60 hover:bg-slate-950/85 border border-white/15 text-white flex items-center justify-center backdrop-blur-sm transition-all cursor-pointer"
                        >
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                            <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>

                        <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-950/60 backdrop-blur-sm border border-white/10">
                          {heroSlides.map((slide, idx) => (
                            <button
                              key={slide._id || idx}
                              type="button"
                              onClick={() => setCurrentSlideIndex(idx)}
                              aria-label={`Go to slide ${idx + 1}`}
                              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                idx === currentSlideIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </>
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950 p-6 sm:p-8 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-300 text-xs font-semibold">
                        Verified Quality
                      </span>
                      <span className="text-xs font-medium text-slate-400">Odisha Delivery</span>
                    </div>

                    <div className="space-y-2.5 my-auto">
                      <p className="text-xs font-semibold uppercase tracking-widest text-blue-300">
                        SmartOdisha Assurance
                      </p>
                      <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug">
                        Curated Essentials, Delivered Direct From Trusted Sellers
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        Browse vetted products with upfront pricing, live tracking links, and
                        dedicated customer care.
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 pt-4 border-t border-white/10 text-center">
                      <div className="rounded-xl bg-white/5 p-2.5">
                        <div className="text-sm sm:text-base font-bold text-white">
                          ₹{freeDeliveryAbove}+
                        </div>
                        <div className="text-[11px] text-slate-400">Free Shipping</div>
                      </div>
                      <div className="rounded-xl bg-white/5 p-2.5">
                        <div className="text-sm sm:text-base font-bold text-white">7 Days</div>
                        <div className="text-[11px] text-slate-400">Return Window</div>
                      </div>
                      <div className="rounded-xl bg-white/5 p-2.5">
                        <div className="text-sm sm:text-base font-bold text-white">
                          {codAdvancePercent}% COD
                        </div>
                        <div className="text-[11px] text-slate-400">Pay On Delivery</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Elevated 4-Pillar Trust Ribbon */}
      <section className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            {
              title: 'Free Odisha Shipping',
              desc: `No delivery fee on orders ₹${freeDeliveryAbove.toLocaleString('en-IN')}+`,
              accent: 'bg-blue-50 text-blue-700 border-blue-100',
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M5 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11v14H9" />
                  <path d="M15 8h4l3 4v5h-2" />
                  <circle cx="7" cy="17" r="2" />
                  <circle cx="17" cy="17" r="2" />
                </svg>
              )
            },
            {
              title: 'Verified Local Stores',
              desc: 'Every merchant and listing passes platform verification',
              accent: 'bg-emerald-50 text-emerald-700 border-emerald-100',
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )
            },
            {
              title: `${codAdvancePercent}% Advance COD`,
              desc: 'Pay smoothly via UPI, cards, or Cash on Delivery',
              accent: 'bg-indigo-50 text-indigo-700 border-indigo-100',
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <path d="M2 10h20" />
                </svg>
              )
            },
            {
              title: '7-Day Easy Returns',
              desc: 'Transparent return & cancellation resolution flow',
              accent: 'bg-amber-50 text-amber-700 border-amber-100',
              icon: (
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M3 3v5h5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )
            }
          ].map((item) => (
            <div
              key={item.title}
              className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow flex items-start gap-3.5"
            >
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${item.accent}`}
              >
                {item.icon}
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                  {item.title}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-1 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories Strip */}
      {visibleCategories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-600">
                Browse By Category
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                Explore Collections
              </h2>
            </div>
            <Link
              to="/products"
              className="text-xs sm:text-sm font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 shrink-0"
            >
              All Categories
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 so-no-scrollbar sm:grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:overflow-visible sm:pb-0">
            {visibleCategories.map((cat) => {
              const initial = (cat.name || 'C').trim().charAt(0).toUpperCase()
              return (
                <Link
                  key={cat._id}
                  to={`/products?category=${encodeURIComponent(cat._id)}`}
                  className="group min-w-[165px] sm:min-w-0 bg-white hover:bg-slate-900 border border-slate-200/90 hover:border-slate-900 rounded-2xl p-4 transition-all duration-200 flex items-center gap-3.5 shadow-sm hover:shadow-md"
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-100 group-hover:from-white/15 group-hover:to-white/10 text-indigo-700 group-hover:text-white font-extrabold text-sm flex items-center justify-center shrink-0 transition-colors">
                    {initial}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-slate-900 group-hover:text-white truncate transition-colors">
                      {cat.name}
                    </div>
                    <div className="text-[11px] text-slate-500 group-hover:text-slate-300 truncate transition-colors">
                      Shop collection
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Curated Products Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-600">
              Curated Selection
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
              Trending Products Right Now
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Fresh arrivals and customer favorites ready to ship across Odisha.
            </p>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-xs sm:text-sm font-bold text-slate-800 shadow-sm transition-all"
          >
            View All Products
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M13 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </div>

        {loadingProducts ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 space-y-3 animate-pulse"
              >
                <div className="aspect-[4/3] rounded-xl bg-slate-100" />
                <div className="h-3.5 bg-slate-100 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
                <div className="h-9 bg-slate-100 rounded-xl w-full mt-2" />
              </div>
            ))}
          </div>
        ) : featuredProducts.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {featuredProducts.map((p, idx) => (
              <ProductCard key={p._id} p={p} authed={!!user} index={idx} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              Explore Our Full Product Catalogue
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Browse all categories and verified local merchant listings inside the SmartOdisha
              catalogue.
            </p>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
            >
              Browse Products
            </Link>
          </div>
        )}
      </section>

      {/* Active Offers & Deals */}
      {visibleOffers.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-amber-600">
                Limited-Time Deals
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                Exclusive Storefront Offers
              </h2>
            </div>
            <Link
              to="/products"
              className="text-xs sm:text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Shop Offers &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {visibleOffers.map((offer) => (
              <Link
                key={offer._id}
                to="/products"
                className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col sm:flex-row"
              >
                <div className="sm:w-48 h-44 sm:h-auto bg-slate-100 shrink-0 overflow-hidden relative">
                  {offer.bannerImage ? (
                    <img
                      src={getImageUrl(offer.bannerImage)}
                      alt={offer.title || 'Special Offer'}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-900 to-indigo-900 flex items-center justify-center text-white font-extrabold text-lg p-4 text-center">
                      {offer.discountPercent ? `${offer.discountPercent}% OFF` : 'Special Deal'}
                    </div>
                  )}
                  {Number(offer.discountPercent) > 0 && (
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold shadow">
                      {offer.discountPercent}% OFF
                    </span>
                  )}
                </div>

                <div className="p-5 flex flex-col justify-between flex-1 min-w-0">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-indigo-700 transition-colors line-clamp-1">
                      {offer.title || 'Curated Marketplace Deal'}
                    </h3>
                    {offer.description && (
                      <p className="text-xs sm:text-sm text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                        {offer.description}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 group-hover:translate-x-1 transition-transform">
                    Explore Eligible Items
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M5 12h14M13 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Popular Verified Sellers */}
      {visibleStores.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-600">
                Trusted Merchants
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">
                Popular Verified Stores
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Direct storefronts vetted for authenticity and timely dispatch.
              </p>
            </div>
            <Link
              to="/products"
              className="text-xs sm:text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Browse All Stores &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {visibleStores.map((store) => {
              const storeImage = store.sellerAvatar || store.logo || store.image
              const initial = (store.name || 'S').trim().charAt(0).toUpperCase()
              const storeLocation = (() => {
                const addr = store.address
                if (!addr) return 'Verified Odisha Storefront'
                if (typeof addr === 'string') return addr.trim() || 'Verified Odisha Storefront'
                if (typeof addr === 'object') {
                  const primary = [addr.city, addr.state].filter(Boolean)
                  if (primary.length > 0) return primary.join(', ')
                  const secondary = [addr.line1, addr.line2, addr.pincode].filter(Boolean)
                  if (secondary.length > 0) return secondary.join(', ')
                }
                return 'Verified Odisha Storefront'
              })()
              return (
                <Link
                  key={store._id}
                  to={`/products?store=${encodeURIComponent(store._id)}`}
                  className="group bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all flex items-center gap-4"
                >
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                    {storeImage ? (
                      <img
                        src={getImageUrl(storeImage)}
                        alt={store.name || 'Verified Store'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-lg font-extrabold text-indigo-700">{initial}</span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate group-hover:text-indigo-700 transition-colors">
                        {store.name}
                      </h3>
                      <span
                        title="Verified Merchant"
                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-100 text-emerald-700 shrink-0"
                      >
                        <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                          <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {storeLocation}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 mt-2">
                      Visit Storefront &rarr;
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Smooth Continuous Promise Marquee */}
      <div className="mt-14 bg-slate-900 border-y border-slate-800 py-3.5 overflow-hidden text-slate-200">
        <div className="so-marquee-track">
          {[...marqueeItems, ...marqueeItems].map((label, idx) => (
            <div key={idx} className="inline-flex items-center gap-6 px-6 text-xs sm:text-sm font-medium">
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Editorial Assurance & Merchant Onboarding Band */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Customer Assurance Card */}
          <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-6">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-indigo-600">
                Built For Shoppers Across Odisha
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2 leading-tight">
                Transparent Pricing, Protected Payments &amp; Reliable Logistics
              </h2>
              <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                From instant online checkout with automated payment reconciliation to flexible{' '}
                {codAdvancePercent}% advance Cash on Delivery and live courier tracking links,
                every order is engineered for peace of mind.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4 pt-4 border-t border-slate-100">
              <div>
                <div className="text-lg sm:text-2xl font-extrabold text-slate-900">
                  100%
                </div>
                <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                  Vetted Seller Listings
                </div>
              </div>
              <div>
                <div className="text-lg sm:text-2xl font-extrabold text-slate-900">
                  ₹{freeDeliveryAbove}+
                </div>
                <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                  Free Delivery Threshold
                </div>
              </div>
              <div>
                <div className="text-lg sm:text-2xl font-extrabold text-slate-900">
                  24/7
                </div>
                <div className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                  Customer Care Channel
                </div>
              </div>
            </div>
          </div>

          {/* Merchant Partner CTA Card */}
          <div className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 text-white p-6 sm:p-8 shadow-xl flex flex-col justify-between gap-6">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-200">
                For Odisha Businesses
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold mt-3 leading-snug">
                Grow Your Store Across Every District
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-2.5 leading-relaxed">
                List your catalogue, manage custom product variants, track orders with automated
                logistics, and receive fast payouts.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/business/request"
                className="px-5 py-2.5 rounded-xl bg-white text-slate-950 hover:bg-slate-100 text-xs sm:text-sm font-bold transition-colors"
              >
                Request Seller Account
              </Link>
              <Link
                to="/business/login"
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                Seller Login
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-10 lg:pb-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-slate-200">
            {/* Brand Summary */}
            <div className="md:col-span-4 space-y-4">
              <Link to="/" className="inline-flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-900 to-indigo-800 text-white font-black text-sm flex items-center justify-center shadow-sm">
                  SO
                </div>
                <div>
                  <span className="text-lg font-extrabold tracking-tight text-slate-900">
                    {CONFIG.BRAND_NAME || 'SmartOdisha'}
                  </span>
                </div>
              </Link>

              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-sm">
                Odisha&apos;s trusted multi-seller commerce platform connecting local stores and
                verified brands directly with shoppers.
              </p>

              <div className="space-y-1.5 text-xs text-slate-600">
                {supportEmail && (
                  <a
                    href={`mailto:${supportEmail}`}
                    className="flex items-center gap-2 hover:text-indigo-600 transition-colors font-medium"
                  >
                    <svg className="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="m22 7-10 6L2 7" />
                    </svg>
                    {supportEmail}
                  </a>
                )}
                {whatsappNumber && (
                  <a
                    href={`https://wa.me/${whatsappNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 hover:text-emerald-600 transition-colors font-medium"
                  >
                    <svg className="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                    </svg>
                    {rawSupportPhone}
                  </a>
                )}
              </div>
            </div>

            {/* Links Columns */}
            <div className="md:col-span-2 space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-900">
                Shop
              </h4>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-600 font-medium">
                <li>
                  <Link to="/products" className="hover:text-indigo-600 transition-colors">
                    All Products
                  </Link>
                </li>
                <li>
                  <Link to="/wishlist" className="hover:text-indigo-600 transition-colors">
                    Wishlist
                  </Link>
                </li>
                <li>
                  <Link to="/cart" className="hover:text-indigo-600 transition-colors">
                    Shopping Cart
                  </Link>
                </li>
                <li>
                  <Link to="/orders" className="hover:text-indigo-600 transition-colors">
                    My Orders
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-900">
                Company &amp; Policies
              </h4>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-600 font-medium">
                <li>
                  <Link to="/about" className="hover:text-indigo-600 transition-colors">
                    About SmartOdisha
                  </Link>
                </li>
                <li>
                  <Link to="/leadership" className="hover:text-indigo-600 transition-colors">
                    Leadership
                  </Link>
                </li>
                <li>
                  <Link to="/privacy-policy" className="hover:text-indigo-600 transition-colors">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms-of-service" className="hover:text-indigo-600 transition-colors">
                    Terms of Service
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-widest text-slate-900">
                Partners &amp; Support
              </h4>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-600 font-medium">
                <li>
                  <Link to="/business/request" className="hover:text-indigo-600 transition-colors">
                    Sell on SmartOdisha
                  </Link>
                </li>
                <li>
                  <Link to="/business/login" className="hover:text-indigo-600 transition-colors">
                    Seller Portal Login
                  </Link>
                </li>
                <li>
                  <Link to="/partner" className="hover:text-indigo-600 transition-colors">
                    Partner Program
                  </Link>
                </li>
                {whatsappNumber && (
                  <li>
                    <a
                      href={`https://wa.me/${whatsappNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-emerald-600 transition-colors"
                    >
                      WhatsApp Support (24/7)
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <p>
              &copy; {new Date().getFullYear()} {CONFIG.BRAND_NAME || 'SmartOdisha'}. All rights
              reserved.
            </p>

            <div className="flex items-center gap-4 font-semibold text-slate-600">
              <a
                href="https://instagram.com/smartodisha.in?igsh=N3c3NnlhOGVmZXho"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-indigo-600 transition-colors"
              >
                Instagram
              </a>
              <a
                href="https://facebook.com/share/18EgsKKhie/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-indigo-600 transition-colors"
              >
                Facebook
              </a>
              <a
                href="https://linkedin.com/in/Smart-Odisha-774a30415?utm_source=share_via&utm_content=profile&utm_medium=member_android"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-indigo-600 transition-colors"
              >
                LinkedIn
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
