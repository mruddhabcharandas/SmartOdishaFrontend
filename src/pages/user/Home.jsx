import React, { useEffect, useState, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CONFIG } from '../../shared/lib/config.js'
import { setSEO, injectJsonLd } from '../../shared/lib/seo.js'
import api from '../../lib/api'
import { getImageUrl } from '../../lib/cloudinary'
import { useAuth } from '../../lib/AuthContext'

export default function Home() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [offers, setOffers] = useState([])
  const [stores, setStores] = useState([])
  const [heroSlides, setHeroSlides] = useState([])
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0)
  const [publicSettings, setPublicSettings] = useState(null)

  useEffect(() => {
    setSEO('SmartOdisha | Premium Shopping Destination', 'Your premium destination for quality products from trusted local stores in Odisha.')
    injectJsonLd({
      "@context": "https://schema.org",
      "@type": "Organization",
      "name": "SmartOdisha",
      "url": window.location.origin,
      "logo": window.location.origin + "/logo.png",
      "description": "Premium shopping platform for quality products from trusted local stores across Odisha."
    })
    api.get('/api/offers?activeOnly=true').then(({ data }) => setOffers(data || [])).catch(() => setOffers([]))
    api.get('/api/public/stores').then(({ data }) => setStores(data?.filter(store => store.isPopular) || [])).catch(() => setStores([]))
    api.get('/api/public/hero-slides').then(({ data }) => setHeroSlides(data || [])).catch(() => setHeroSlides([]))
    api.get('/api/public/settings').then(({ data }) => { if (data && typeof data === 'object') setPublicSettings(data) }).catch(() => {})
  }, [])

  useEffect(() => {
    if (heroSlides.length <= 1) return
    const interval = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % heroSlides.length)
    }, 4500)
    return () => clearInterval(interval)
  }, [heroSlides])

  const supportEmail = useMemo(() => {
    return String(publicSettings?.supportEmail || CONFIG.SUPPORT_EMAIL || '').trim()
  }, [publicSettings])

  const whatsappNumber = useMemo(() => {
    const raw = String(publicSettings?.supportPhone || CONFIG.SUPPORT_WHATSAPP || '').trim()
    const digits = raw.replace(/\D/g, '')
    if (!digits) return ''
    return digits.length === 10 ? `91${digits}` : digits
  }, [publicSettings])

  const tickerLoop = useMemo(() => {
    const neutral = [
      { key: 'n1', label: 'Free Delivery on Orders Above ₹499*', pill: 'FREE SHIPPING' },
      { key: 'n2', label: 'COD Available Across Odisha', pill: 'CASH ON DELIVERY' },
      { key: 'n3', label: '7-Day Easy Returns', pill: 'HASSLE-FREE' },
      { key: 'n4', label: '100% Secure Payments', pill: 'TRUSTED' }
    ]
    return [...neutral, ...neutral]
  }, [])

  return (
    <div className="home-root min-h-screen">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');
        * { box-sizing: border-box; }
        body { font-family: 'Inter', sans-serif; }
        
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
        
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }

        .home-root {
          font-family: 'Inter', sans-serif;
          background: linear-gradient(180deg, #070b14 0%, #0b1120 45%, #0f172a 100%);
          color: #f8fafc;
        }


        .top-ticker {
          background: linear-gradient(90deg, #070b14, #0f172a, #1e1b4b);
          color: #e2e8f0;
          padding: 8px 20px;
          font-size: 12px;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        @media (max-width: 640px) {
          .top-ticker { justify-content: center; text-align: center; gap: 8px; }
        }
        .ticker-right { display: flex; gap: 12px; }
        .ticker-link { color: white; text-decoration: none; font-weight: 700; transition: all 0.2s; padding: 5px 14px; border-radius: 100px; background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.18); font-size:11px; letter-spacing: 0.08em; text-transform: uppercase; }
        .ticker-link:hover { background: rgba(255,255,255,0.22); transform: translateY(-1px); }

        .hero {
          color: white;
          padding: 80px 20px 100px;
          position: relative;
          overflow: hidden;
          background: linear-gradient(135deg, #070b14 0%, #0f172a 50%, #1e1b4b 100%);
        }
        .hero::before {
          content: '';
          position: absolute;
          top: -180px;
          left: 50%;
          transform: translateX(-50%);
          width: 800px;
          height: 500px;
          border-radius: 50%;
          background: radial-gradient(ellipse, rgba(99,102,241,0.22), transparent 65%);
          pointer-events: none;
        }
        .hero-inner {
          max-width: 1280px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 40px;
          position: relative;
          z-index: 1;
        }
        .hero-left {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 24px;
        }
        .hero-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 18px;
          background: rgba(255, 255, 255, 0.1);
          border: 1px solid rgba(255, 255, 255, 0.2);
          backdrop-filter: blur(12px);
          border-radius: 100px;
          font-size: 11px;
          font-weight: 800;
          width: fit-content;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #bfdbfe;
        }
        .hero-eyebrow span.dot { width: 6px; height: 6px; border-radius: 50%; background: #60a5fa; box-shadow: 0 0 8px rgba(96,165,250,0.7); }
        .hero-title {
          font-family: 'Inter', sans-serif;
          font-size: clamp(34px, 5.5vw, 60px);
          font-weight: 900;
          line-height: 1.1;
          letter-spacing: -0.025em;
          color: white;
        }
        .hero-title .accent {
          background: linear-gradient(90deg, #93c5fd, #a5b4fc, #d8b4fe);
          background-size: 200% 200%;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: gradient 8s ease infinite;
        }
        .hero-desc {
          font-size: 16px;
          line-height: 1.65;
          color: #e2e8f0;
          max-width: 560px;
          font-weight: 500;
        }
        @media (max-width: 640px) {
          .hero-desc { font-size: 14px; }
        }
        .hero-search {
          display: flex;
          width: 100%;
          max-width: 560px;
          gap: 0px;
          margin-top: 8px;
        }
        .hero-search-input {
          flex: 1;
          padding: 16px 20px;
          border-radius: 14px 0 0 14px;
          border: 1px solid rgba(255,255,255,0.15);
          border-right: none;
          outline: none;
          font-size: 14px;
          font-weight: 500;
          background: rgba(255,255,255,0.08);
          backdrop-filter: blur(10px);
          color: white;
          transition: all 0.3s;
        }
        .hero-search-input::placeholder {
          color: #94a3b8;
        }
        .hero-search-input:focus {
          background: rgba(255,255,255,0.15);
          border-color: rgba(99,102,241,0.5);
        }
        .hero-search-btn {
          padding: 16px 28px;
          border-radius: 0 14px 14px 0;
          border: none;
          background: linear-gradient(135deg, #3b82f6, #4f46e5, #7c3aed);
          color: white;
          font-weight: 800;
          font-size: 11px;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          cursor: pointer;
          transition: all 0.3s;
          box-shadow: 0 8px 24px rgba(79,70,229,0.3);
        }
        .hero-search-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 32px rgba(79,70,229,0.4);
        }
        .hero-cta {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 12px;
        }
        .btn-primary {
          background: linear-gradient(135deg, #2563eb, #4f46e5, #7c3aed);
          color: white;
          border: none;
          padding: 15px 32px;
          border-radius: 14px;
          font-weight: 800;
          font-size: 11px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          cursor: pointer;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
          box-shadow: 0 10px 26px rgba(79,70,229,0.35);
        }
        .btn-primary:hover {
          transform: translateY(-3px) scale(1.02);
          box-shadow: 0 14px 32px rgba(79,70,229,0.48);
        }
        .btn-secondary {
          background: rgba(255,255,255,0.08);
          color: white;
          border: 1px solid rgba(255,255,255,0.15);
          padding: 14px 30px;
          border-radius: 14px;
          font-weight: 800;
          font-size: 11px;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          cursor: pointer;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          backdrop-filter: blur(10px);
          transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        .btn-secondary:hover {
          border-color: #6366f1;
          background: rgba(255,255,255,0.15);
          transform: translateY(-2px);
        }
        .hero-right {
          display: flex;
          justify-content: center;
          align-items: center;
          position: relative;
          width: 100%;
        }
        .hero-image {
          width: 100%;
          max-width: 800px;
          height: auto;
          border-radius: 28px;
          box-shadow: 0 20px 60px -20px rgba(79,70,229,0.3);
          transition: all 0.5s ease;
          animation: float 6s ease-in-out infinite;
        }
        .hero-image:hover {
          transform: scale(1.03);
          box-shadow: 0 30px 80px -30px rgba(79,70,229,0.4);
        }

        .hero-slider-container {
          width: 100%;
          max-width: 800px;
          aspect-ratio: 16/9;
          border-radius: 28px;
          overflow: hidden;
          position: relative;
          box-shadow: 0 20px 60px -20px rgba(79,70,229,0.3);
          animation: float 6s ease-in-out infinite;
          background: rgba(255,255,255,0.05);
        }
        .hero-slider-container:hover {
          transform: scale(1.02);
          box-shadow: 0 30px 80px -30px rgba(79,70,229,0.4);
        }
        .hero-slide {
          position: absolute;
          inset: 0;
          opacity: 0;
          transition: opacity 0.8s ease-in-out;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
        }
        .hero-slide.active {
          opacity: 1;
          z-index: 10;
        }
        .hero-slide-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .hero-slide-title-overlay {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          background: linear-gradient(transparent, rgba(0,0,0,0.85));
          color: white;
          padding: 24px;
          font-weight: 800;
          font-size: 16px;
          z-index: 20;
          text-align: left;
          letter-spacing: 0.02em;
        }


        .features {
          max-width: 1280px;
          margin: 0 auto;
          padding: 0 20px;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
          position: relative;
          z-index: 10;
        }
        @media (min-width: 768px) {
          .features { grid-template-columns: repeat(4, 1fr); gap: 16px; }
        }
        .feature-card {
          background: rgba(15,23,42,0.88);
          border: 1px solid rgba(99,102,241,0.22);
          border-radius: 20px;
          padding: 24px 20px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          box-shadow: 0 12px 30px rgba(2,6,23,0.45);
          text-align: center;
          transition: all 0.3s ease;
          cursor: pointer;
          animation: fadeInUp 0.5s ease both;
          position: relative;
          overflow: hidden;
        }
        .feature-card:nth-child(1) { animation-delay: 0s; }
        .feature-card:nth-child(2) { animation-delay: 0.1s; }
        .feature-card:nth-child(3) { animation-delay: 0.2s; }
        .feature-card:nth-child(4) { animation-delay: 0.3s; }
        @keyframes fadeInUp { from { opacity:0; transform: translateY(14px); } to { opacity:1; transform: translateY(0); } }
        .feature-card::before { content: ''; position: absolute; top:0; left:0; right:0; height:2px; background: linear-gradient(90deg, transparent, rgba(129,140,248,0.45), transparent); opacity:0; transition: opacity 0.2s; }
        .feature-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 18px 36px rgba(2,6,23,0.6);
          border-color: rgba(129,140,248,0.45);
        }
        .feature-card:hover::before { opacity:1; }
        .feature-icon {
          width: 56px;
          height: 56px;
          background: rgba(79,70,229,0.16);
          border: 1px solid rgba(129,140,248,0.28);
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .feature-icon svg { width: 24px; height: 24px; color: #93c5fd; }
        .feature-text h4 {
          font-size: 14px;
          font-weight: 800;
          color: #f8fafc;
          margin: 0;
        }
        .feature-text p {
          font-size: 12px;
          color: #94a3b8;
          margin: 4px 0 0 0;
          font-weight: 500;
        }

        .section-wrapper {
          max-width: 1280px;
          margin: 0 auto;
          padding: 48px 20px;
        }
        @media (max-width: 640px) {
          .section-wrapper { padding: 32px 16px; }
        }
        .section-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          margin-bottom: 24px;
          gap: 24px;
        }
        .section-title-group {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .section-eyebrow {
          font-size: 10px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.16em;
          color: #a5b4fc;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .section-eyebrow::before { content: ''; width: 20px; height: 2px; background: rgba(165,180,252,0.45); border-radius: 2px; }
        .section-title {
          font-family: 'Inter', sans-serif;
          font-size: clamp(24px, 3.6vw, 34px);
          font-weight: 900;
          color: #f8fafc;
          margin: 0;
          letter-spacing: -0.025em;
        }
        .section-subtitle {
          font-size: 13px;
          color: #94a3b8;
          margin: 0;
          font-weight: 500;
          max-width: 500px;
        }
        .section-btn {
          padding: 10px 20px;
          background: rgba(15,23,42,0.85);
          border: 1px solid rgba(99,102,241,0.3);
          border-radius: 12px;
          color: #c7d2fe;
          font-weight: 800;
          font-size: 11px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          cursor: pointer;
          text-decoration: none;
          transition: all 0.3s;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .section-btn:hover {
          background: #4f46e5;
          color: white;
          border-color: #4f46e5;
          transform: translateY(-2px);
        }

        /* Boutique Popular Sellers */
        .popular-sellers-section {
          position: relative;
        }
        .boutique-stores-grid {
          display: grid;
          grid-template-columns: repeat(1, 1fr);
          gap: 22px;
        }
        @media (min-width: 640px) {
          .boutique-stores-grid { grid-template-columns: repeat(2, 1fr); gap: 24px; }
        }
        @media (min-width: 1024px) {
          .boutique-stores-grid { grid-template-columns: repeat(3, 1fr); gap: 26px; }
        }
        @media (min-width: 1280px) {
          .boutique-stores-grid { grid-template-columns: repeat(4, 1fr); gap: 28px; }
        }
        .boutique-store-card {
          background: #0f172a;
          border: 1px solid rgba(148,163,184,0.16);
          border-radius: 20px;
          overflow: hidden;
          cursor: pointer;
          text-decoration: none;
          color: #f8fafc;
          transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
          box-shadow: 0 12px 32px rgba(2, 6, 23, 0.45);
          display: flex;
          flex-direction: column;
          position: relative;
        }
        .boutique-store-card:hover {
          transform: translateY(-6px);
          box-shadow: 0 18px 40px rgba(79, 70, 229, 0.25), 0 0 0 1px rgba(129, 140, 248, 0.4);
          border-color: transparent;
        }
        .boutique-store-banner {
          height: 76px;
          width: 100%;
          background: linear-gradient(135deg, #070b14 0%, #0f172a 55%, #1e1b4b 100%);
          position: relative;
          display: flex;
          align-items: flex-start;
          justify-content: flex-end;
          padding: 10px 14px;
        }
        .boutique-banner-pattern {
          position: absolute;
          inset: 0;
          opacity: 0.15;
          background-image: radial-gradient(#ffffff 1px, transparent 1px);
          background-size: 10px 10px;
        }
        .boutique-state-pill {
          position: relative;
          z-index: 2;
          font-size: 9.5px;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          background: rgba(255, 255, 255, 0.18);
          color: #f8fafc;
          border: 1px solid rgba(255, 255, 255, 0.25);
          backdrop-filter: blur(8px);
          padding: 3px 9px;
          border-radius: 100px;
        }
        .boutique-avatar-wrapper {
          display: flex;
          justify-content: center;
          margin-top: -42px;
          position: relative;
          z-index: 3;
        }
        .boutique-avatar-ring {
          width: 84px;
          height: 84px;
          border-radius: 50%;
          padding: 4px;
          background: white;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .boutique-avatar-img {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          object-fit: cover;
          background: #f8fafc;
        }
        .boutique-avatar-fallback {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: linear-gradient(135deg, #4f46e5, #7c3aed);
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 26px;
        }
        .boutique-content {
          padding: 14px 20px 20px;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          flex: 1;
        }
        .boutique-name {
          font-size: 16px;
          font-weight: 800;
          color: #f8fafc;
          margin-bottom: 6px;
          display: -webkit-box;
          -webkit-line-clamp: 1;
          -webkit-box-orient: vertical;
          overflow: hidden;
          letter-spacing: -0.01em;
        }
        .boutique-badges-row {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          flex-wrap: wrap;
          margin-bottom: 10px;
        }
        .boutique-verified-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 11px;
          font-weight: 700;
          color: #6ee7b7;
          background: rgba(16, 185, 129, 0.14);
          border: 1px solid rgba(52, 211, 153, 0.28);
          padding: 2.5px 8px;
          border-radius: 100px;
        }
        .boutique-city-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 11px;
          font-weight: 600;
          color: #cbd5e1;
          background: rgba(255,255,255,0.08);
          border: 1px solid rgba(255,255,255,0.14);
          padding: 2.5px 8px;
          border-radius: 100px;
        }
        .boutique-desc {
          font-size: 12.5px;
          color: #94a3b8;
          line-height: 1.5;
          margin-bottom: 16px;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          flex: 1;
        }
        .boutique-action {
          width: 100%;
          padding: 10px 16px;
          border-radius: 12px;
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(255,255,255,0.14);
          color: #e2e8f0;
          font-size: 12px;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: all 0.2s;
        }
        .boutique-store-card:hover .boutique-action {
          background: linear-gradient(135deg, #2563eb, #4f46e5, #7c3aed);
          color: white;
          border-color: transparent;
        }

        .products-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
        }
        @media (min-width: 640px) {
          .products-grid { grid-template-columns: repeat(3, 1fr); gap: 16px; }
        }
        @media (min-width: 1024px) {
          .products-grid { grid-template-columns: repeat(4, 1fr); gap: 20px; }
        }
        .product-card {
          background: white;
          border: 1px solid rgba(79,70,229,0.1);
          border-radius: 18px;
          overflow: hidden;
          cursor: pointer;
          text-decoration: none;
          color: #1e1b2e;
          transition: all 0.3s ease;
          box-shadow: 0 2px 12px rgba(79,70,229,0.04);
          display: flex;
          flex-direction: column;
          position: relative;
        }
        .product-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 6px 24px rgba(99,102,241,0.12);
          border-color: rgba(99,102,241,0.2);
        }
        .product-card::before { content:''; position:absolute; top:0; left:0; right:0; height:2px; background: linear-gradient(90deg, transparent, rgba(79,70,229,0.2), transparent); opacity:0; transition: opacity 0.2s; }
        .product-card:hover::before { opacity:1; }
        .product-image-container {
          width: 100%;
          aspect-ratio: 1;
          background: #f8fafc;
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          overflow: hidden;
          padding: 16px;
        }
        .product-image {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }
        .product-content {
          padding: 12px 12px 16px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .product-name {
          font-size: 13px;
          font-weight: 600;
          color: #1e1b2e;
          line-height: 1.4;
        }
        .product-price-row {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .product-price {
          font-family: 'Inter', sans-serif;
          font-size: 20px;
          font-weight: 700;
          color: #4f46e5;
          letter-spacing: 0.03em;
        }
        .product-mrp {
          font-size: 12px;
          color: #9ca3af;
          text-decoration: line-through;
        }

        .offers {
          background: transparent;
        }
        .offers-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 16px;
        }
        @media (min-width: 768px) { .offers-grid { grid-template-columns: repeat(2, 1fr); gap: 20px; } }
        .offer-card {
          position: relative;
          border-radius: 22px;
          overflow: hidden;
          aspect-ratio: 16/9;
          background: linear-gradient(135deg, #090d16 0%, #0f172a 55%, #1e1b4b 100%);
          border: 1px solid rgba(99,102,241,0.24);
          box-shadow: 0 12px 32px rgba(2,6,23,0.45);
          transition: all 0.3s ease;
        }
        .offer-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 18px 40px rgba(79,70,229,0.28);
        }
        .offer-card::before {
          content: '';
          position: absolute;
          inset: 0;
          background-image: 
            radial-gradient(circle at 0% 0%, rgba(255,255,255,0.2) 0%, transparent 50%),
            radial-gradient(circle at 100% 100%, rgba(255,255,255,0.15) 0%, transparent 50%);
          pointer-events: none;
        }
        .offer-content {
          position: absolute;
          inset: 0;
          padding: 32px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          color: white;
        }
        @media (max-width: 640px) {
          .offer-content { padding: 24px; }
        }
        .offer-tag {
          display: inline-flex;
          background: white;
          color: #4f46e5;
          padding: 6px 16px;
          border-radius: 100px;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.12em;
          width: fit-content;
          margin-bottom: 12px;
        }
        .offer-title {
          font-family: 'Inter', sans-serif;
          font-size: clamp(22px, 3.4vw, 32px);
          font-weight: 900;
          margin: 0 0 8px 0;
          line-height: 1.15;
          letter-spacing: -0.02em;
        }
        .offer-desc {
          font-size: 13px;
          color: rgba(255,255,255,0.9);
          font-weight: 500;
          max-width: 360px;
        }
        .offer-btn {
          width: fit-content;
          margin-top: 20px;
          background: white;
          color: #4f46e5;
          border: none;
          padding: 12px 24px;
          border-radius: 12px;
          font-weight: 800;
          font-size: 11px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          cursor: pointer;
          text-decoration: none;
          transition: all 0.3s;
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
        .offer-btn:hover {
          transform: translateY(-2px);
        }

        .ticker {
          background: linear-gradient(90deg, #070b14, #0f172a, #1e1b4b);
          border-top: 1px solid rgba(99,102,241,0.18);
          border-bottom: 1px solid rgba(99,102,241,0.18);
          padding: 12px 0;
          overflow: hidden;
        }
        .ticker-inner {
          display: flex;
          width: fit-content;
          animation: ticker 30s linear infinite;
        }
        @keyframes ticker {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .ticker-item {
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 0 48px;
          color: white;
          font-weight: 700;
          font-size: 12px;
          white-space: nowrap;
        }
        .ticker-highlight {
          background: white;
          color: #4f46e5;
          padding: 6px 18px;
          border-radius: 100px;
          font-weight: 800;
          font-size: 11px;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }

        .stats {
          background: linear-gradient(135deg, #070b14 0%, #0f172a 52%, #1e1b4b 100%);
          color: white;
          padding: 60px 20px;
          position: relative;
        }
        .stats-inner {
          max-width: 1280px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 32px;
          position: relative;
          z-index: 1;
        }
        @media (min-width: 768px) {
          .stats-inner { grid-template-columns: repeat(4, 1fr); gap: 40px; }
        }
        .stat-item { 
          text-align: center; 
          transition: all 0.3s ease;
        }
        .stat-item:hover {
          transform: translateY(-4px);
        }
        .stat-num {
          font-family: 'Inter', sans-serif;
          font-size: clamp(32px, 5vw, 44px);
          font-weight: 900;
          line-height: 1;
          margin-bottom: 8px;
          color: white;
          letter-spacing: -0.025em;
        }
        .stat-label {
          font-size: 13px;
          font-weight: 700;
          color: rgba(255,255,255,0.9);
          text-transform: uppercase;
          letter-spacing: 0.12em;
        }

        footer {
          background: white;
          border-top: 1px solid rgba(79,70,229,0.1);
        }
      `}</style>


      {/* Top Ticker */}
      <div className="top-ticker">
        <span>✦ Free Delivery over ₹499 (selected orders) • T&amp;C Apply • 7-Day Returns</span>
        <div className="ticker-right">
          <Link to="/orders" className="ticker-link">Track Order</Link>
          <a href={`https://wa.me/${whatsappNumber || CONFIG.SUPPORT_WHATSAPP}`} target="_blank" rel="noopener noreferrer" className="ticker-link">24/7 Support</a>
        </div>
      </div>

      {/* Hero */}
      <section className="hero relative overflow-hidden">
        {/* Animated background elements */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
          <div className="absolute -top-20 -left-20 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl floating"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-indigo-500/20 rounded-full blur-3xl floating" style={{ animationDelay: '3s' }}></div>
        </div>
        <div className="hero-inner">
          <div className="hero-left">
            <div className="hero-eyebrow">
          <span className="dot"></span>
          <span>Odisha's Premium Marketplace</span>
        </div>
            <h1 className="hero-title">
              Shop the Best of <span className="accent">Odisha</span>
            </h1>
            <p className="hero-desc">
              Experience premium shopping with curated products from trusted local stores. Enjoy fast delivery, secure payments, and exclusive deals across Odisha.
            </p>

            <div className="hero-cta">
              <Link to="/products" className="btn-primary">
                Explore Products
                <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
              <Link to="/about" className="btn-secondary">
                About SmartOdisha
                <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </div>
          <div className="hero-right">
            {heroSlides.length > 0 ? (
              <div className="hero-slider-container">
                {heroSlides.map((slide, idx) => (
                  <div
                    key={slide._id}
                    className={`hero-slide ${idx === currentSlideIndex ? 'active' : ''}`}
                    onClick={() => slide.link && navigate(slide.link)}
                    style={{ cursor: slide.link ? 'pointer' : 'default' }}
                  >
                    <img src={slide.image?.url || slide.image} alt={slide.title || 'Slide'} className="hero-slide-img" />
                    {slide.title && (
                      <div className="hero-slide-title-overlay">
                        {slide.title}
                      </div>
                    )}
                  </div>
                ))}
                {heroSlides.length > 1 && (
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-20">
                    {heroSlides.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={(e) => { e.stopPropagation(); setCurrentSlideIndex(idx); }}
                        className={`w-2 h-2 rounded-full transition-all ${idx === currentSlideIndex ? 'bg-white w-4' : 'bg-white/50'}`}
                        style={{ border: 'none', padding: 0, cursor: 'pointer' }}
                      />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <img src="/banner.jpeg" alt="SmartOdisha Banner" className="hero-image" />
            )}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="features">
        <div className="feature-card">
          <div className="feature-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"/>
            </svg>
          </div>
          <div className="feature-text">
            <h4>Free Delivery</h4>
            <p>On orders above ₹499 • T&amp;C apply</p>
          </div>
        </div>
        <div className="feature-card">
          <div className="feature-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
          </div>
          <div className="feature-text">
            <h4>Easy Returns</h4>
            <p>7-day hassle-free returns</p>
          </div>
        </div>
        <div className="feature-card">
          <div className="feature-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
            </svg>
          </div>
          <div className="feature-text">
            <h4>Secure Payments</h4>
            <p>100% encrypted checkout</p>
          </div>
        </div>
        <div className="feature-card">
          <div className="feature-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
            </svg>
          </div>
          <div className="feature-text">
            <h4>Fast Shipping</h4>
            <p>Reliable delivery across Odisha</p>
          </div>
        </div>
      </section>



      {/* Our Popular Sellers */}
      {stores.length > 0 && (
        <section className="section-wrapper popular-sellers-section">
          <div className="section-header">
            <div className="section-title-group">
              <span className="section-eyebrow">Trusted Partners</span>
              <h2 className="section-title">Popular Sellers</h2>
              <p className="section-subtitle">Shop from verified local sellers offering the best products and service</p>
            </div>
          </div>
          <div className="boutique-stores-grid">
            {stores.map((store) => {
              const avatarSrc = store.sellerAvatar?.url || store.logo || store.image?.url
              const city = typeof store.address === 'string'
                ? store.address
                : (store.address?.city || 'Odisha')

              return (
                <Link
                  key={store._id}
                  to={`/products?store=${store._id}`}
                  className="boutique-store-card"
                >
                  <div className="boutique-store-banner">
                    <div className="boutique-banner-pattern"></div>
                    <span className="boutique-state-pill">ODISHA VERIFIED</span>
                  </div>

                  <div className="boutique-avatar-wrapper">
                    <div className="boutique-avatar-ring">
                      {avatarSrc ? (
                        <img
                          src={getImageUrl(avatarSrc, 400)}
                          alt={store.name}
                          className="boutique-avatar-img"
                        />
                      ) : (
                        <div className="boutique-avatar-fallback">
                          <span className="boutique-initial">
                            {store.name?.charAt(0)?.toUpperCase() || 'S'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="boutique-content">
                    <h3 className="boutique-name" title={store.name}>
                      {store.name}
                    </h3>

                    <div className="boutique-badges-row">
                      <span className="boutique-verified-badge">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        Verified Partner
                      </span>
                      <span className="boutique-city-badge">
                        📍 {city}
                      </span>
                    </div>

                    <p className="boutique-desc">
                      Authentic local craftsmanship & premium collections directly from trusted Odisha merchant.
                    </p>

                    <div className="boutique-action">
                      <span>Visit Store</span>
                      <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                      </svg>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Offers */}
      {offers.length > 0 && (
        <section className="offers">
          <div className="section-wrapper">
            <div className="section-header">
              <div className="section-title-group">
                <span className="section-eyebrow">Limited Time</span>
                <h2 className="section-title">Hot Deals & Offers</h2>
                <p className="section-subtitle">Don't miss out on these exclusive offers available for a limited time</p>
              </div>
            </div>
            <div className="offers-grid">
              {offers.map((offer, i) => (
                <div key={i} className="offer-card">
                  {offer.bannerImage && (
                    <img
                      src={getImageUrl(offer.bannerImage, 1200)}
                      alt={offer.title}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', position: 'absolute', inset: 0, opacity: 0.25 }}
                    />
                  )}
                  <div className="offer-content">
                    {offer.discountPercent && (
                      <div className="offer-tag">{offer.discountPercent}% OFF</div>
                    )}
                    <h3 className="offer-title">{offer.title || 'Amazing Deals'}</h3>
                    <p className="offer-desc">{offer.description || 'Shop now for exclusive discounts and offers on premium products'}</p>
                    <Link to="/products" className="offer-btn">
                      Shop the Offer
                      <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                      </svg>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Ticker */}
      <div className="ticker">
        <div className="ticker-inner">
          {tickerLoop.map((item, i) => (
            <div key={`${item.key}-${i}`} className="ticker-item">
              <span>✦</span>
              <span>{item.label}</span>
              <span className="ticker-highlight">{item.pill}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Stats */}
      <section className="stats">
        <div className="stats-inner">
          <div className="stat-item">
            <div className="stat-num">15K+</div>
            <div className="stat-label">Happy Customers</div>
          </div>
          <div className="stat-item">
            <div className="stat-num">1K+</div>
            <div className="stat-label">Products</div>
          </div>
          <div className="stat-item">
            <div className="stat-num">100+</div>
            <div className="stat-label">Trusted Stores</div>
          </div>
          <div className="stat-item">
            <div className="stat-num">24/7</div>
            <div className="stat-label">Customer Support</div>
          </div>
        </div>
      </section>



      {/* Footer */}
      <footer className="bg-slate-950 border-t border-slate-800/80 py-16 text-slate-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row gap-10 items-start lg:items-center justify-between mb-12 pb-10 border-b border-slate-800/80">
            <div className="flex items-center gap-5">
              <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center overflow-hidden shadow-2xl shadow-indigo-900/30">
                <img
                  src="/logo.png"
                  alt="SmartOdisha"
                  className="h-full w-full object-contain p-2"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-black tracking-tighter leading-none">
                  <span className="text-white">SMART</span>
                  <span className="text-blue-400">ODISHA</span>
                </span>
                <span className="text-[11px] font-semibold text-slate-400 tracking-widest mt-1" style={{ 
                  background: 'linear-gradient(90deg, #93c5fd, #a5b4fc, #d8b4fe, #93c5fd)', 
                  backgroundSize: '300% 100%', 
                  WebkitBackgroundClip: 'text', 
                  WebkitTextFillColor: 'transparent', 
                  animation: 'gradientMove 5s linear infinite'
                }}>PREMIUM SHOPPING DESTINATION</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 items-center">
              <Link to="/business/login" className="px-6 py-3 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 rounded-xl text-white text-xs font-black uppercase tracking-widest hover:shadow-lg hover:scale-105 transition-all shadow-xl shadow-indigo-900/30">
                Seller Login
              </Link>
              <a href={`mailto:${supportEmail}`} className="flex items-center gap-2 text-slate-300 hover:text-blue-400 transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                  <polyline points="22,6 12,13 2,6"/>
                </svg>
                <span className="text-sm font-semibold">Email Us</span>
              </a>
              <a href={`https://wa.me/${whatsappNumber || CONFIG.SUPPORT_WHATSAPP}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-slate-300 hover:text-emerald-400 transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="#25D366">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                  <path d="M12 0C5.373 0 0 5.373 0 12c0 2.646.917 5.082 2.477 7.053L0 24l5.247-1.342C7.317 23.678 9.585 24 12 24c6.627 0 12-5.373 12-12 0-6.627-5.373-12-12-12z"/>
                </svg>
                <span className="text-sm font-semibold">WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-10 mb-10">
            <div>
              <h4 className="text-[11px] font-black text-white uppercase tracking-widest mb-5">Quick Links</h4>
              <div className="flex flex-col gap-3">
                <Link to="/products" className="text-slate-400 text-sm font-semibold hover:text-blue-400 transition-colors">Shop Products</Link>
                <Link to="/about" className="text-slate-400 text-sm font-semibold hover:text-blue-400 transition-colors">About Us</Link>
                <Link to="/orders" className="text-slate-400 text-sm font-semibold hover:text-blue-400 transition-colors">Track Order</Link>
                <Link to="/business/request" className="text-slate-400 text-sm font-semibold hover:text-blue-400 transition-colors">Become a Seller</Link>
              </div>
            </div>
            
            <div>
              <h4 className="text-[11px] font-black text-white uppercase tracking-widest mb-5">Support & Help</h4>
              <div className="flex flex-col gap-3">
                <a href={`mailto:${supportEmail}`} className="text-slate-400 text-sm font-semibold hover:text-blue-400 transition-colors">
                  Customer Support
                </a>
                <a href={`https://wa.me/${whatsappNumber || CONFIG.SUPPORT_WHATSAPP}`} target="_blank" rel="noopener noreferrer" className="text-slate-400 text-sm font-semibold hover:text-emerald-400 transition-colors">
                  WhatsApp Support (24/7)
                </a>
                <Link to="/orders" className="text-slate-400 text-sm font-semibold hover:text-blue-400 transition-colors">Track Orders</Link>
                <Link to="/wishlist" className="text-slate-400 text-sm font-semibold hover:text-blue-400 transition-colors">My Wishlist</Link>
              </div>
            </div>

            <div>
              <h4 className="text-[11px] font-black text-white uppercase tracking-widest mb-5">Legal & Governance</h4>
              <div className="flex flex-col gap-3">
                <Link to="/leadership" className="text-slate-400 text-sm font-semibold hover:text-blue-400 transition-colors">Leadership & Management</Link>
                <Link to="/privacy-policy" className="text-slate-400 text-sm font-semibold hover:text-blue-400 transition-colors">Privacy Policy</Link>
                <Link to="/terms-of-service" className="text-slate-400 text-sm font-semibold hover:text-blue-400 transition-colors">Terms of Service</Link>
              </div>
            </div>

            <div>
              <h4 className="text-[11px] font-black text-white uppercase tracking-widest mb-5">Follow Us</h4>
              <div className="flex gap-4">
                <a href="https://instagram.com/smartodisha.in?igsh=N3c3NnlhOGVmZXho" target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:bg-indigo-600/20 hover:text-blue-400 hover:border-indigo-500/40 transition-all">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
                  </svg>
                </a>
                <a href="https://facebook.com/share/18EgsKKhie/" target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:bg-indigo-600/20 hover:text-blue-400 hover:border-indigo-500/40 transition-all">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12.073c0 6.001 4.388 10.966 10.125 11.855v-8.383h-3.047v-3.472h3.047V9.413c0-3.007 1.789-4.668 4.533-4.668 1.31 0 2.686.238 2.686.238v2.953h-1.514c-1.488 0-1.952.925-1.952 1.874v2.256h3.321l-.531 3.472h-2.79v8.383c5.736-.889 10.125-5.854 10.125-11.855z"/>
                  </svg>
                </a>
                <a href="https://linkedin.com/in/Smart-Odisha-774a30415?utm_source=share_via&utm_content=profile&utm_medium=member_android" target="_blank" rel="noopener noreferrer" className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:bg-indigo-600/20 hover:text-blue-400 hover:border-indigo-500/40 transition-all">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.447 20.452h-3.554V14.89c0-1.337-.026-3.057-1.86-3.057-1.864 0-2.151 1.453-2.151 2.963v5.647H9.322V9h3.414v1.561h.046c.477-.9 1.637-1.859 3.37-1.859 3.601 0 4.268 2.37 4.268 5.455v6.295zM5.337 7.433a2.06 2.06 0 0 1-2.063-2.065c0-1.141.92-2.064 2.063-2.064 1.142 0 2.064.923 2.064 2.064 0 1.142-.922 2.065-2.064 2.065zM7.105 20.452H3.568V9h3.537v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z"/>
                  </svg>
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] font-semibold text-slate-500 uppercase tracking-widest pt-6 border-t border-slate-800/80">
            <span>© {new Date().getFullYear()} SmartOdisha. All rights reserved.</span>
            <span>Made with ❤️ in Odisha</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
