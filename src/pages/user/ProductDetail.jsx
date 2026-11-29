import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import api from '../../lib/api';
import { getImageUrl } from '../../lib/cloudinary';
import { useCart, getStockStatus } from '../../lib/CartContext';
import { useWishlist } from '../../lib/WishlistContext';
import { setSEO, injectJsonLd } from '../../shared/lib/seo.js';
import { useToast } from '../../components/Toast';
import RecommendationModal from '../../components/RecommendationModal';
import ProductCard from '../../components/ProductCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useAuth } from '../../lib/AuthContext';
import { isColorAttributeName, parseColorValue, formatColorDisplayName } from '../../shared/lib/colorUtils.js';

function sortVariantValues(lowKey, values) {
  const arr = [...values];
  const storageLike = /ram|rom|storage|memory|capacity|variant|model/i.test(lowKey) && !/screen|display|camera|inch|hz|refresh/i.test(lowKey);
  if (storageLike) {
    return arr.sort((a, b) => {
      const na = parseFloat(String(a).replace(/[^\d.]/g, '')) || 0;
      const nb = parseFloat(String(b).replace(/[^\d.]/g, '')) || 0;
      if (na !== nb) return na - nb;
      return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
    });
  }
  return arr.sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' }));
}

const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;500;600;700&display=swap');

  :root {
    --bg: #f8fafc;
    --bg2: #f1f5f9;
    --card: #ffffff;
    --ink: #0f172a;
    --ink2: #334155;
    --ink3: #64748b;
    --ink4: #94a3b8;
    --border: rgba(79,70,229,0.1);
    --border2: rgba(79,70,229,0.15);
    --primary: #4f46e5;
    --primary-dark: #4338ca;
    --primary-dim: rgba(79,70,229,0.08);
    --primary-glow: rgba(79,70,229,0.2);
    --secondary: #7c3aed;
    --secondary-dim: rgba(124,58,237,0.08);
    --green: #10b981;
    --green-dim: rgba(16,185,129,0.08);
    --red: #ef4444;
    --yellow: #f59e0b;
    --yellow-dim: rgba(245,158,11,0.08);
    --r-sm: 8px;
    --r-md: 12px;
    --r-lg: 18px;
    --r-xl: 28px;
    --shadow-sm: 0 1px 2px rgba(79,70,229,0.03), 0 1px 1px rgba(79,70,229,0.04);
    --shadow-md: 0 4px 12px -2px rgba(79,70,229,0.08), 0 2px 4px -1px rgba(79,70,229,0.04);
    --shadow-lg: 0 10px 25px -5px rgba(79,70,229,0.12), 0 4px 6px -2px rgba(79,70,229,0.04);
    --t: 0.25s ease;
  }

  * { box-sizing: border-box; margin: 0; padding: 0; }

  .pd { font-family: 'DM Sans', system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--ink); min-height: 100vh; }

  /* ── Topbar ── */
  .pd-nav {
    position: sticky; top: 0; z-index: 50;
    background: rgba(255,255,255,0.95);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border-bottom: 1px solid var(--border);
    padding: 0 16px;
    height: 56px;
    display: flex; align-items: center; gap: 12px;
  }
  .pd-nav-back {
    width: 38px; height: 38px; border-radius: 50%;
    border: 1px solid var(--border); background: var(--card);
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; color: var(--ink2);
    transition: var(--t);
    flex-shrink: 0;
  }
  .pd-nav-back:hover { background: var(--bg2); border-color: var(--border2); }
  .pd-nav-title { font-size: 14px; font-weight: 600; color: var(--ink); flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pd-nav-actions { display: flex; gap: 8px; flex-shrink: 0; }
  .pd-nav-btn {
    width: 38px; height: 38px; border-radius: 50%;
    border: 1px solid var(--border); background: var(--card);
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; color: var(--ink2);
    transition: var(--t);
  }
  .pd-nav-btn:hover { background: var(--bg2); }
  .pd-nav-btn.active { color: var(--red); background: rgba(239,68,68,0.08); border-color: rgba(239,68,68,0.15); }

  @media (min-width: 768px) {
    .pd-nav { display: none; }
  }

  /* ── Breadcrumb ── */
  .pd-bc {
    display: none;
    align-items: center; gap: 8px;
    padding: 24px 24px 0;
    max-width: 1280px; margin: 0 auto;
    font-size: 13px; font-weight: 500; color: var(--ink3);
    flex-wrap: wrap;
  }
  .pd-bc a { color: var(--ink3); text-decoration: none; transition: color var(--t); }
  .pd-bc a:hover { color: var(--primary); }
  .pd-bc-sep { color: var(--ink4); }
  @media (min-width: 768px) { .pd-bc { display: flex; } }

  /* ── Main Layout ── */
  .pd-main {
    max-width: 1280px; margin: 0 auto;
    padding: 16px 16px 140px;
    display: flex; flex-direction: column; gap: 16px;
  }
  @media (min-width: 768px) {
    .pd-main { padding: 24px 24px 80px; gap: 24px; }
  }
  @media (min-width: 1024px) {
    .pd-main {
      display: grid;
      grid-template-columns: 1.1fr 1fr;
      grid-template-rows: auto;
      gap: 40px;
      align-items: start;
    }
    .pd-left-col { grid-column: 1; grid-row: 1 / 99; position: sticky; top: 24px; }
    .pd-right-col { grid-column: 2; display: flex; flex-direction: column; gap: 16px; }
  }

  /* ── Card base ── */
  .pd-card {
    background: var(--card);
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    box-shadow: 0 2px 12px -2px rgba(15, 23, 42, 0.04);
    overflow: hidden;
    transition: all var(--t);
  }
  .pd-card:hover { box-shadow: 0 8px 24px -4px rgba(15, 23, 42, 0.08); }
  .pd-card-body { padding: 20px; }
  @media (min-width: 768px) { .pd-card-body { padding: 26px; } }

  /* ── Image Gallery ── */
  .pd-gallery { display: flex; flex-direction: column; gap: 12px; }

  .pd-stage {
    position: relative;
    background: radial-gradient(circle at center, #ffffff 40%, #f8fafc 100%);
    border: 1px solid #e2e8f0;
    border-radius: 20px;
    box-shadow: 0 4px 20px -2px rgba(15, 23, 42, 0.05);
    overflow: hidden;
    aspect-ratio: 1;
    cursor: zoom-in;
    display: flex;
    align-items: center;
    justify-content: center;
    order: 1;
  }

  .pd-stage-img {
    width: 100%; height: 100%;
    object-fit: contain;
    padding: 28px;
    transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    display: block;
  }
  .pd-stage:hover .pd-stage-img { transform: scale(1.05); }

  .pd-stage-no-img {
    width: 100%; height: 100%;
    display: flex; align-items: center; justify-content: center;
    color: var(--ink4);
  }

  .pd-badge-off {
    position: absolute; top: 16px; left: 16px; z-index: 10;
    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
    color: #fff;
    font-size: 12px; font-weight: 800;
    padding: 5px 12px; border-radius: 8px;
    box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
    letter-spacing: 0.03em;
  }

  .pd-stage-badge-zoom {
    position: absolute; bottom: 12px; right: 12px; z-index: 10;
    background: rgba(255, 255, 255, 0.92);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border: 1px solid #e2e8f0;
    color: #475569;
    font-size: 11px; font-weight: 600;
    padding: 5px 11px; border-radius: 20px;
    display: flex; align-items: center; gap: 5px;
    pointer-events: none;
    box-shadow: 0 2px 8px rgba(0,0,0,0.06);
    transition: all 0.2s ease;
  }
  .pd-stage:hover .pd-stage-badge-zoom { color: var(--primary); border-color: rgba(79,70,229,0.3); }

  .pd-img-skeleton {
    position: absolute; inset: 0;
    background: linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%);
    background-size: 200% 100%;
    animation: shimmer 1.5s infinite;
  }
  @keyframes shimmer { 0%{background-position:200% 0} 100%{background-position:-200% 0} }

  /* Thumbs */
  .pd-thumbs {
    order: 2;
    display: flex; gap: 10px;
    overflow-x: auto; padding: 4px 2px;
    scrollbar-width: none;
  }
  .pd-thumbs::-webkit-scrollbar { display: none; }
  
  .pd-thumb {
    width: 72px; height: 72px; flex-shrink: 0;
    background: var(--card);
    border: 2px solid #e2e8f0;
    border-radius: 12px;
    overflow: hidden; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    transition: all var(--t); padding: 6px;
  }
  .pd-thumb:hover { border-color: var(--primary); transform: translateY(-2px); }
  .pd-thumb.on { border-color: var(--primary); background: var(--primary-dim); box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.2); }
  .pd-thumb img { width: 100%; height: 100%; object-fit: contain; border-radius: 6px; }

  @media (min-width: 768px) {
    .pd-gallery {
      display: grid;
      grid-template-columns: 80px 1fr;
      gap: 16px;
      align-items: start;
    }
    .pd-thumbs {
      order: 1;
      flex-direction: column;
      max-height: 520px;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 2px;
    }
    .pd-stage {
      order: 2;
    }
  }

  /* Dots */
  .pd-dots { display: flex; justify-content: center; gap: 6px; padding: 2px 0; order: 3; }
  .pd-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--border2); border: none; cursor: pointer; transition: var(--t); padding: 0; }
  .pd-dot.on { background: var(--primary); width: 24px; border-radius: 100px; }

  @media (min-width: 768px) {
    .pd-dots { display: none; }
  }

  /* ── Product Info Card ── */
  .pd-info { display: flex; flex-direction: column; gap: 0; }

  .pd-brand-strip {
    display: inline-flex; align-items: center; gap: 6px;
    font-size: 12px; font-weight: 700;
    text-transform: uppercase; letter-spacing: 0.06em;
    color: var(--primary); margin-bottom: 12px;
  }
  .pd-brand-strip::before { content:''; width:16px; height:2px; background:var(--primary); border-radius:2px; }

  .pd-title {
    font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: clamp(22px, 3.5vw, 29px);
    font-weight: 700; color: #0f172a;
    line-height: 1.3; letter-spacing: -0.02em;
    margin-bottom: 12px;
  }

  .pd-meta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 4px; }
  .pd-rating {
    display: inline-flex; align-items: center; gap: 5px;
    background: #059669; color: #fff;
    font-size: 12px; font-weight: 700;
    padding: 3px 9px; border-radius: 6px;
  }
  .pd-rating-ct { font-size: 13px; font-weight: 500; color: var(--ink3); }
  .pd-assured {
    font-size: 11px; font-weight: 800;
    color: #4338ca;
    background: #eef2ff;
    border: 1px solid #e0e7ff;
    padding: 3px 9px; border-radius: 6px;
    letter-spacing: 0.02em;
  }

  /* Price Section */
  .pd-price-block {
    margin-top: 20px;
    padding: 16px 20px;
    background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
    border: 1px solid #e2e8f0;
    border-radius: 14px;
  }
  .pd-price-lbl {
    font-size: 11px; font-weight: 800;
    text-transform: uppercase; letter-spacing: 0.08em;
    color: #059669; margin-bottom: 6px;
  }
  .pd-price-row { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
  .pd-price {
    font-family: 'DM Sans', sans-serif;
    font-size: clamp(30px, 5vw, 38px);
    font-weight: 800; color: #0f172a;
    line-height: 1; letter-spacing: -0.02em;
  }
  .pd-price-mrp {
    font-size: 16px; font-weight: 500;
    color: #94a3b8; text-decoration: line-through;
  }
  .pd-save {
    background: #dcfce7; color: #15803d;
    font-size: 12.5px; font-weight: 800;
    padding: 3px 9px; border-radius: 6px;
  }
  .pd-tax { font-size: 12px; color: var(--ink3); font-weight: 500; margin-top: 8px; }

  /* Stock */
  .pd-stock {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 6px 14px; border-radius: 20px;
    font-size: 12px; font-weight: 700;
    letter-spacing: 0.02em;
    margin-top: 14px;
  }
  .pd-stock.in { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
  .pd-stock.low { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
  .pd-stock.out { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
  .pd-stock-dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
  .pd-stock.in .pd-stock-dot { box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.25); animation: pdPulse 2s infinite; }
  .pd-stock.low .pd-stock-dot { box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.25); }
  @keyframes pdPulse {
    0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.5); }
    70% { transform: scale(1); box-shadow: 0 0 0 6px rgba(16, 185, 129, 0); }
    100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
  }

  /* Action Buttons in Info Card (Share & Wishlist) */
  .pd-head-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
  .pd-btn-action {
    width: 42px; height: 42px; border-radius: 50%;
    background: var(--card); border: 1px solid #e2e8f0;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; color: var(--ink2);
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    flex-shrink: 0;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  }
  .pd-btn-action:hover { background: var(--bg2); border-color: #cbd5e1; color: var(--ink); transform: translateY(-1px); }
  .pd-btn-action.active { color: var(--red); background: rgba(239,68,68,0.08); border-color: rgba(239,68,68,0.12); }

  .pd-meta-share {
    display: inline-flex; align-items: center; gap: 5px;
    background: #f1f5f9; color: #475569;
    font-size: 11px; font-weight: 700;
    padding: 3px 9px; border-radius: 6px;
    border: 1px solid #e2e8f0;
    cursor: pointer; transition: all 0.2s;
    margin-left: auto;
  }
  .pd-meta-share:hover { background: #e2e8f0; color: #0f172a; }

  /* Share Modal */
  .pd-share-modal-overlay {
    position: fixed; inset: 0; z-index: 1000;
    background: rgba(15, 23, 42, 0.6);
    backdrop-filter: blur(8px);
    display: flex; align-items: center; justify-content: center;
    padding: 16px;
  }
  .pd-share-modal {
    background: #ffffff;
    border-radius: 24px;
    max-width: 440px; width: 100%;
    padding: 24px;
    box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.25);
    border: 1px solid #f1f5f9;
    position: relative;
    animation: pdModalIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes pdModalIn {
    from { opacity: 0; transform: scale(0.95); }
    to { opacity: 1; transform: scale(1); }
  }

  /* Trust Badges */
  .pd-trust-badges {
    display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;
    margin-top: 20px; padding-top: 20px; border-top: 1px solid #e2e8f0;
  }
  @media (min-width: 500px) {
    .pd-trust-badges { grid-template-columns: repeat(4, 1fr); }
  }
  .pd-trust-item {
    display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px;
    background: #f8fafc; border: 1px solid #f1f5f9; padding: 12px 8px; border-radius: 12px;
    transition: all 0.2s ease;
  }
  .pd-trust-item:hover { background: #f1f5f9; border-color: #e2e8f0; }
  .pd-trust-icon {
    width: 34px; height: 34px; border-radius: 50%;
    background: #eef2ff; display: flex; align-items: center;
    justify-content: center; color: #4f46e5;
  }
  .pd-trust-text { font-size: 11px; font-weight: 700; color: #334155; line-height: 1.2; }

  /* ── Divider Label ── */
  .pd-dlabel {
    font-size: 12px; font-weight: 700;
    text-transform: uppercase; letter-spacing: 0.08em;
    color: var(--ink3);
    display: flex; align-items: center; gap: 12px;
    margin-bottom: 16px;
  }
  .pd-dlabel::after { content:''; flex:1; height:1px; background:var(--border); }

  /* ── Seller Card ── */
  .pd-seller-inner {
    display: flex; align-items: center; justify-content: space-between;
    padding: 16px 20px; gap: 16px;
  }
  .pd-seller-left { display: flex; align-items: center; gap: 14px; flex: 1; min-width: 0; }
  .pd-seller-av {
    width: 48px; height: 48px; border-radius: 12px;
    border: 1px solid var(--border);
    overflow: hidden; flex-shrink: 0;
    background: var(--bg2);
    display: flex; align-items: center; justify-content: center;
    font-size: 24px;
  }
  .pd-seller-av img { width: 100%; height: 100%; object-fit: cover; }
  .pd-seller-info { flex: 1; min-width: 0; }
  .pd-seller-lbl { font-size: 11px; font-weight: 600; color: var(--ink3); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 2px; }
  .pd-seller-name { font-size: 14px; font-weight: 600; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pd-seller-rating { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600; color: #fff; background: var(--green); padding: 2px 6px; border-radius: 4px; margin-top: 4px; }
  
  .pd-seller-btn {
    background: var(--card); border: 1px solid var(--primary);
    color: var(--primary); font-size: 12px; font-weight: 600;
    padding: 8px 16px; border-radius: 6px; cursor: pointer;
    transition: all 0.2s; white-space: nowrap; text-decoration: none;
    display: inline-flex; align-items: center; gap: 6px;
  }
  .pd-seller-btn:hover { background: var(--primary); color: #fff; }

  /* ── Variants ── */
  .pd-var-section { padding: 20px; }
  .pd-var-row { display: flex; flex-direction: column; gap: 20px; }
  .pd-var-lbl {
    font-size: 12px; font-weight: 600; color: var(--ink2);
    margin-bottom: 12px;
    display: flex; justify-content: space-between; align-items: center;
  }
  .pd-var-lbl span { color: var(--ink); font-weight: 600; text-transform: none; letter-spacing: normal; }
  
  .pd-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  
  /* Circular Color Swatch */
  .pd-color-swatch {
    width: 42px; height: 42px; border-radius: 50%;
    border: 2px solid #e2e8f0; background: var(--card);
    cursor: pointer; transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    position: relative; display: flex; align-items: center; justify-content: center;
    padding: 0;
  }
  .pd-color-swatch:hover:not(.disabled) { border-color: var(--primary); transform: scale(1.06); }
  .pd-color-swatch.on {
    border-color: var(--primary);
    box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.25);
  }
  .pd-color-swatch-inner {
    width: calc(100% - 8px); height: calc(100% - 8px); border-radius: 50%;
    box-shadow: inset 0 1px 3px rgba(0,0,0,0.15);
  }
  .pd-color-swatch.oos { opacity: 0.6; }
  .pd-swatch-oos-line {
    position: absolute; width: 100%; height: 2px;
    background: #ef4444; transform: rotate(-45deg); opacity: 0.85;
    pointer-events: none;
  }
  .pd-color-swatch.disabled {
    opacity: 0.35; cursor: not-allowed; pointer-events: none;
  }
  .pd-color-swatch.disabled::after {
    content: ''; position: absolute; width: 100%; height: 2px;
    background: var(--ink3); transform: rotate(-45deg); opacity: 0.7;
  }

  /* Option Box Card */
  .pd-chip-card {
    padding: 9px 15px; border: 1.5px solid #e2e8f0;
    background: var(--card); color: var(--ink);
    font-size: 13.5px; font-weight: 600; border-radius: 10px;
    cursor: pointer; transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1); font-family: inherit;
    line-height: 1.2; text-align: center;
    min-width: 68px; display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
  }
  .pd-chip-card:hover:not(.disabled):not(.on) { border-color: var(--primary); background: #f8fafc; transform: translateY(-1px); }
  .pd-chip-card.on {
    border-color: var(--primary); background: rgba(79, 70, 229, 0.08);
    color: var(--primary); box-shadow: 0 0 0 1px var(--primary);
  }
  .pd-chip-card.oos {
    color: #94a3b8;
    background: #f8fafc;
    border-color: #e2e8f0;
  }
  .pd-chip-card.oos.on {
    border-color: #ef4444;
    background: #fef2f2;
    color: #b91c1c;
    box-shadow: 0 0 0 1px #ef4444;
  }
  .pd-chip-oos-tag {
    font-size: 9.5px; font-weight: 700; color: #ef4444; text-transform: uppercase; letter-spacing: 0.02em;
  }
  .pd-chip-card.disabled { opacity: 0.35; cursor: not-allowed; pointer-events: none; text-decoration: line-through; }

  /* ── Delivery ── */
  .pd-del-body { padding: 20px; }

  .pd-addr-card {
    background: var(--bg2);
    border: 1px solid var(--border);
    border-radius: var(--r-md);
    padding: 16px;
    display: flex; justify-content: space-between; align-items: center;
  }
  .pd-addr-top { display: flex; flex-direction: column; gap: 4px; }
  .pd-addr-lbl2 { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--ink3); }
  .pd-addr-change {
    background: var(--card); border: 1px solid var(--border);
    color: var(--primary); font-size: 12px; font-weight: 600;
    cursor: pointer; font-family: inherit; padding: 6px 14px;
    border-radius: 6px; transition: all 0.2s;
  }
  .pd-addr-change:hover { background: var(--primary); color: #fff; border-color: var(--primary); }
  .pd-addr-val { font-size: 14px; font-weight: 600; color: var(--ink); }

  .pd-pin-row { display: flex; gap: 10px; }
  .pd-pin-input {
    flex: 1; padding: 12px 16px;
    border: 2px solid var(--border);
    border-radius: 8px;
    font-size: 14px; font-weight: 500; font-family: inherit;
    outline: none; background: var(--bg); color: var(--ink);
    transition: var(--t);
  }
  .pd-pin-input:focus { border-color: var(--primary); background: var(--card); }
  .pd-pin-btn {
    padding: 12px 20px;
    background: var(--primary); color: #fff;
    border: none; border-radius: 8px;
    font-size: 14px; font-weight: 600; font-family: inherit;
    cursor: pointer; transition: var(--t); white-space: nowrap;
  }
  .pd-pin-btn:hover:not(:disabled) { background: var(--primary-dark); }
  .pd-pin-btn:disabled { opacity: 0.5; cursor: not-allowed; }

  .pd-del-result {
    margin-top: 16px; padding: 14px 16px;
    border-radius: 10px; font-size: 13px;
    line-height: 1.5;
  }
  .pd-del-result.ok { background: #ecfdf5; border: 1px solid #d1fae5; color: #065f46; }
  .pd-del-result.fail { background: #fef2f2; border: 1px solid #fee2e2; color: #991b1b; }
  .pd-del-result.out-of-stock { background: #fff1f2; border: 1px solid #ffe4e6; color: #9f1239; }
  .pd-del-eta { font-weight: 700; display: flex; align-items: center; gap: 8px; font-size: 13.5px; }
  .pd-del-details { font-size: 12px; color: var(--ink2); margin-top: 6px; padding-left: 23px; font-weight: 500; }

  /* ── Tabs ── */
  .pd-tabs-wrap { padding: 20px 20px 0; }
  .pd-tabs {
    display: inline-flex;
    gap: 4px;
    background: var(--bg2);
    padding: 4px;
    border-radius: 8px;
    margin-bottom: 20px;
  }
  .pd-tab {
    padding: 10px 16px;
    border: none; background: transparent;
    font-size: 13px; font-weight: 600;
    color: var(--ink3); border-radius: 6px;
    cursor: pointer; font-family: inherit;
    transition: var(--t);
  }
  .pd-tab.on { background: var(--card); color: var(--ink); box-shadow: var(--shadow-sm); }
  .pd-tab:hover:not(.on) { color: var(--ink2); }

  .pd-tab-body { padding: 0 20px 20px; }

  .pd-highlights { list-style: none; display: flex; flex-direction: column; gap: 8px; }
  .pd-hi {
    display: flex; align-items: flex-start; gap: 10px;
    padding: 10px 14px;
    background: var(--bg); border-radius: 6px;
    font-size: 13px; color: var(--ink2); font-weight: 500; line-height: 1.5;
  }
  .pd-hi-icon { color: var(--primary); margin-top: 2px; flex-shrink: 0; }

  .pd-desc {
    font-size: 14px; color: var(--ink2); line-height: 1.8; font-weight: 400;
    overflow: hidden;
  }
  .pd-readmore {
    background: none; border: none; color: var(--primary);
    font-size: 13px; font-weight: 600; cursor: pointer;
    font-family: inherit; padding: 10px 0 0;
    display: inline-flex; align-items: center; gap: 4px;
  }

  .pd-specs { width: 100%; border-collapse: collapse; }
  .pd-specs tr { border-bottom: 1px solid var(--border); }
  .pd-specs tr:last-child { border-bottom: none; }
  .pd-specs td { padding: 12px 0; vertical-align: top; font-size: 13px; }
  .pd-specs .sk { width: 40%; color: var(--ink3); font-weight: 500; padding-right: 12px; }
  .pd-specs .sv { color: var(--ink); font-weight: 600; }

  /* ── CTA Buttons ── */
  .pd-cta {
    display: flex; gap: 12px;
  }
  .pd-btn-cart {
    flex: 1; padding: 15px 20px;
    background: linear-gradient(135deg, #1e1b4b 0%, #312e81 60%, #4338ca 100%); color: #fff;
    border: none; border-radius: 12px;
    font-size: 14px; font-weight: 700; font-family: inherit;
    cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;
    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    box-shadow: 0 4px 14px rgba(49, 46, 129, 0.25);
  }
  .pd-btn-cart:hover:not(:disabled) {
    background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 60%, #3730a3 100%);
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(49, 46, 129, 0.38);
  }
  .pd-btn-cart:active:not(:disabled) { transform: scale(0.98); }

  .pd-btn-buy {
    flex: 1; padding: 15px 20px;
    background: linear-gradient(135deg, #4f46e5 0%, #6366f1 50%, #7c3aed 100%); color: #fff;
    border: none; border-radius: 12px;
    font-size: 14px; font-weight: 700; font-family: inherit;
    cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px;
    transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    box-shadow: 0 4px 14px rgba(99, 102, 241, 0.3);
  }
  .pd-btn-buy:hover:not(:disabled) {
    background: linear-gradient(135deg, #4338ca 0%, #4f46e5 50%, #6d28d9 100%);
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(99, 102, 241, 0.45);
  }
  .pd-btn-buy:active:not(:disabled) { transform: scale(0.98); }
  .pd-btn-cart:disabled, .pd-btn-buy:disabled { background: #f1f5f9; color: var(--ink4); cursor: not-allowed; box-shadow: none; }

  /* Out of Stock CTA */
  .pd-btn-oos {
    width: 100%; padding: 16px 20px;
    background: #fef2f2; color: #b91c1c;
    border: 1.5px solid #fecaca; border-radius: 12px;
    font-size: 14px; font-weight: 700; font-family: inherit;
    display: flex; align-items: center; justify-content: center; gap: 8px;
    cursor: not-allowed; text-transform: uppercase; letter-spacing: 0.5px;
    box-shadow: none; user-select: none;
  }

  /* ── Mobile Sticky CTA ── */
  .pd-sticky-cta {
    position: fixed; bottom: 0; left: 0; right: 0; z-index: 40;
    background: rgba(255,255,255,0.98);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
    border-top: 1px solid #e2e8f0;
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
    display: flex; gap: 10px;
    box-shadow: 0 -4px 16px rgba(15, 23, 42, 0.08);
  }
  @media (min-width: 768px) { .pd-sticky-cta { display: none; } }

  .pd-mob-cart {
    flex: 1; padding: 14px;
    background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%); color: #fff;
    border: none; border-radius: 12px;
    font-size: 13px; font-weight: 700; font-family: inherit;
    cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;
    transition: var(--t);
    text-transform: uppercase;
    box-shadow: 0 3px 10px rgba(30, 27, 75, 0.2);
  }
  .pd-mob-cart:hover:not(:disabled) { transform: translateY(-2px); }
  .pd-mob-cart:active:not(:disabled) { transform: scale(0.98); }

  .pd-mob-buy {
    flex: 1; padding: 14px;
    background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); color: #fff;
    border: none; border-radius: 12px;
    font-size: 13px; font-weight: 700; font-family: inherit;
    cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;
    transition: var(--t);
    text-transform: uppercase;
    box-shadow: 0 3px 10px rgba(99, 102, 241, 0.25);
  }
  .pd-mob-buy:hover:not(:disabled) { transform: translateY(-2px); }
  .pd-mob-buy:active:not(:disabled) { transform: scale(0.98); }
  .pd-mob-cart:disabled, .pd-mob-buy:disabled { background: #f1f5f9; color: var(--ink4); cursor: not-allowed; box-shadow: none; }

  .pd-mob-oos {
    flex: 1; padding: 14px;
    background: #fef2f2; color: #b91c1c;
    border: 1.5px solid #fecaca; border-radius: 12px;
    font-size: 13px; font-weight: 700; font-family: inherit;
    display: flex; align-items: center; justify-content: center; gap: 6px;
    cursor: not-allowed; text-transform: uppercase; letter-spacing: 0.5px;
    user-select: none;
  }

  /* ── Hide desktop CTA on mobile ── */
  .pd-desktop-cta { display: none; }
  @media (min-width: 768px) { .pd-desktop-cta { display: flex; } }

  /* ── Recommendations ── */
  .pd-recs-wrap {
    max-width: 1280px; margin: 0 auto;
    padding: 0 16px 140px;
  }
  @media (min-width: 768px) { .pd-recs-wrap { padding: 0 24px 80px; } }

  .pd-recs-hd {
    display: flex; align-items: center; gap: 16px;
    margin-bottom: 20px;
  }
  .pd-recs-title {
    font-family: 'Inter', sans-serif;
    font-size: 20px; font-weight: 700;
    color: var(--ink);
  }
  .pd-recs-line { flex: 1; height: 1px; background: var(--border); }

  .pd-recs-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
  }
  @media (min-width: 540px) { .pd-recs-grid { grid-template-columns: repeat(3, 1fr); gap: 16px; } }
  @media (min-width: 900px) { .pd-recs-grid { grid-template-columns: repeat(4, 1fr); gap: 20px; } }

  /* ── Lightbox ── */
  .pd-lb {
    position: fixed; inset: 0; z-index: 200;
    background: rgba(0,0,0,0.95);
    display: flex; align-items: center; justify-content: center;
    padding: 20px;
  }
  .pd-lb img { max-width: 90vw; max-height: 85vh; object-fit: contain; }
  .pd-lb-close {
    position: absolute; top: 20px; right: 20px;
    width: 44px; height: 44px; border-radius: 50%;
    background: rgba(255,255,255,0.1);
    border: 1px solid rgba(255,255,255,0.2);
    color: #fff; font-size: 22px;
    cursor: pointer; display: flex; align-items: center; justify-content: center;
    transition: var(--t);
  }
  .pd-lb-close:hover { background: rgba(255,255,255,0.2); }

  /* ── Loading / Error ── */
  .pd-loading {
    min-height: 100vh; background: var(--bg);
    display: flex; align-items: center; justify-content: center;
  }
  .pd-error {
    min-height: 100vh; background: var(--bg);
    display: flex; align-items: center; justify-content: center; padding: 24px;
  }
  .pd-error-card {
    background: var(--card); border: 1px solid var(--border);
    border-radius: var(--r-lg); padding: 48px 36px;
    text-align: center; max-width: 400px; width: 100%;
    box-shadow: var(--shadow-lg);
  }
  .pd-error-emoji { font-size: 56px; margin-bottom: 24px; }
  .pd-error-h { font-family: 'Inter', sans-serif; font-size: 24px; font-weight: 700; margin-bottom: 12px; }
  .pd-error-p { font-size: 14px; color: var(--ink3); line-height: 1.6; margin-bottom: 32px; }
  .pd-error-btn {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 12px 24px;
    background: var(--primary); color: #fff;
    border-radius: 8px;
    font-size: 14px; font-weight: 600;
    text-decoration: none; transition: var(--t);
  }
  .pd-error-btn:hover { background: var(--primary-dark); }
`;

export default function ProductDetail() {
  const { idOrSlug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { addToCart, refreshCart } = useCart();
  const { isInWishlist, addToWishlist, removeFromWishlist } = useWishlist();
  const { notify } = useToast();
  const { user, isAuthenticated, refreshProfile } = useAuth();

  const { data: p, isLoading: loading, error: queryError } = useQuery({
    queryKey: ['product', idOrSlug, user?._id],
    queryFn: () => api.get(`/api/products/${idOrSlug}`).then(res => res.data),
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 60 * 24,
  });

  useEffect(() => {
    if (isAuthenticated) refreshProfile();
  }, [isAuthenticated, refreshProfile]);

  useEffect(() => {
    api.get('/api/public/settings')
      .then(({ data }) => {
        if (data && data.freeDeliveryAbove !== undefined) {
          setFreeDeliveryAbove(Number(data.freeDeliveryAbove));
        }
        if (data) {
          setCodConfig(prev => ({
            activeDeliveryChannel: data.activeDeliveryChannel ?? prev.activeDeliveryChannel,
            shadowfaxCodFee: data.shadowfaxCodFee ?? prev.shadowfaxCodFee,
            delhiveryCodFeePercent: data.delhiveryCodFeePercent ?? prev.delhiveryCodFeePercent,
            delhiveryCodFeeMin: data.delhiveryCodFeeMin ?? prev.delhiveryCodFeeMin,
            delhiveryCodFeeMax: data.delhiveryCodFeeMax ?? prev.delhiveryCodFeeMax
          }));
        }
      })
      .catch(err => console.error("Failed to load settings:", err));
  }, []);

  const { data: similarProducts = [] } = useQuery({
    queryKey: ['recommendations', idOrSlug],
    queryFn: async () => {
      try {
        const res = await api.get(`/api/products/${idOrSlug}/recommendations?limit=8`);
        if (res.data && res.data.length > 0) return res.data;
        const fb = await api.get('/api/products?limit=8');
        return fb.data?.items || [];
      } catch {
        try { const fb = await api.get('/api/products?limit=8'); return fb.data?.items || []; }
        catch { return []; }
      }
    },
    enabled: !!idOrSlug,
    staleTime: 1000 * 60 * 60,
  });

  const normalizeAttrs = (attrs, sku = '', productAttributes = []) => {
    const result = {};
    if (attrs && typeof attrs === 'object') {
      const obj = attrs instanceof Map ? Object.fromEntries(attrs) : attrs;
      Object.entries(obj).forEach(([k, v]) => {
        if (k && k !== 'sku') result[k.toLowerCase().trim()] = String(v || '').trim();
      });
    }
    const targetSku = sku || (attrs && typeof attrs === 'object' ? attrs.sku : null);
    if (Object.keys(result).length === 0 && targetSku) {
      const parts = String(targetSku).split('-').map(s => s.trim()).filter(Boolean);
      const attrKeys = (Array.isArray(productAttributes) ? productAttributes : [])
        .map(a => a.split(':')[0]?.toLowerCase().trim()).filter(Boolean);
      if (parts.length >= 2) {
        if (attrKeys.length > 0) {
          attrKeys.forEach((key, idx) => { if (parts[idx + 1]) result[key] = parts[idx + 1].toLowerCase(); });
        } else {
          result.model = parts[1].toLowerCase();
          if (parts.length >= 3) result.variant = parts.slice(2).join('-').toLowerCase();
        }
      }
    }
    return result;
  };

  const [error, setError] = useState(null);
  const [selected, setSelected] = useState({});
  const [imgLoading, setImgLoading] = useState(false);
  const [activeVariant, setActiveVariant] = useState(null);
  const [activeImg, setActiveImg] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [recOpen, setRecOpen] = useState(false);
  const [recItems, setRecItems] = useState([]);
  const [deliveryInfo, setDeliveryInfo] = useState(null);
  const [checkingDelivery, setCheckingDelivery] = useState(false);
  const [pincode, setPincode] = useState('');
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [activeTab, setActiveTab] = useState('highlights');
  const [freeDeliveryAbove, setFreeDeliveryAbove] = useState(999);
  const [codConfig, setCodConfig] = useState({
    activeDeliveryChannel: 'SHADOWFAX',
    shadowfaxCodFee: 9,
    delhiveryCodFeePercent: 5,
    delhiveryCodFeeMin: 40,
    delhiveryCodFeeMax: 100
  });
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [buyNowLoading, setBuyNowLoading] = useState(false);

  const variantAttrs = useMemo(() => {
    if (!p) return [];
    const ordered = [];
    const seen = new Set();
    const add = (rawKey) => {
      if (!rawKey || typeof rawKey !== 'string') return;
      const lk = rawKey.toLowerCase().trim();
      if (!lk || seen.has(lk)) return;
      seen.add(lk);
      ordered.push(rawKey.trim());
    };
    const attrs = Array.isArray(p.attributes) ? p.attributes : [];
    attrs.forEach(a => { const parts = a.split(':'); if (parts[0]) add(parts[0].trim()); });
    const extras = [];
    if (Array.isArray(p.variants)) {
      p.variants.forEach(v => {
        const vAttrs = normalizeAttrs(v.attributes, v.sku, p.attributes);
        Object.keys(vAttrs || {}).forEach(k => {
          if (!k || typeof k !== 'string') return;
          const lk = k.toLowerCase().trim();
          if (!seen.has(lk)) extras.push(k.trim());
        });
      });
    }
    const uniqExtra = [...new Map(extras.map(e => [e.toLowerCase().trim(), e])).values()];
    uniqExtra.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    uniqExtra.forEach(add);
    if (ordered.length === 0 && Array.isArray(p.variants) && p.variants.length > 0) return ['Option'];
    return ordered;
  }, [p]);

  const matchedVariant = useMemo(() => {
    if (!p || !p.variants || !Array.isArray(p.variants) || !p.variants.length) return null;
    if (variantAttrs.length === 1 && variantAttrs[0] === 'Option') {
      const val = selected['option'];
      if (!val) return null;
      return p.variants.find(v => v.isActive !== false && (v.sku === val || v._id === val)) || null;
    }
    return p.variants.find(v => {
      if (v.isActive === false) return false;
      const vAttrs = normalizeAttrs(v.attributes, v.sku, p.attributes);
      return variantAttrs.every(attr => {
        const lowAttr = attr.toLowerCase().trim();
        const val = selected[lowAttr];
        if (!val) return false;
        let matchVal = false;
        Object.entries(vAttrs).forEach(([vk, vv]) => {
          if (vk.toLowerCase().trim() === lowAttr && String(vv || '').toLowerCase().trim() === String(val || '').toLowerCase().trim()) matchVal = true;
        });
        return matchVal;
      });
    });
  }, [p, selected, variantAttrs]);

  const safeNum = (val) => { const n = Number(val); return isNaN(n) || !isFinite(n) ? 0 : n; };

  const minPrice = useMemo(() => {
    if (!p) return 0;
    let base;
    if (!Array.isArray(p.variants) || p.variants.length === 0) {
      base = safeNum(p.originalStorePrice ?? p.price ?? 0);
    } else {
      const av = p.variants.filter(v => v.isActive !== false && safeNum(v.originalStorePrice ?? v.price ?? 0) > 0);
      base = av.length === 0 ? safeNum(p.originalStorePrice ?? p.price ?? 0) : Math.min(...av.map(v => safeNum(v.originalStorePrice ?? v.price ?? 0)));
    }
    return Math.round(base * (1 + safeNum(p?.store?.storePercentage ?? 0) / 100));
  }, [p]);

  const currentPrice = useMemo(() => {
    const base = matchedVariant ? safeNum(matchedVariant.originalStorePrice ?? matchedVariant.price ?? 0) : safeNum(p?.originalStorePrice ?? p?.price ?? 0);
    return Math.round(base * (1 + safeNum(p?.store?.storePercentage ?? 0) / 100));
  }, [matchedVariant, p]);

  const currentMrp = useMemo(() => {
    const base = matchedVariant ? safeNum(matchedVariant.mrp ?? 0) : safeNum(p?.mrp ?? 0);
    return base;
  }, [matchedVariant, p]);

  const currentStock = matchedVariant?.stock ?? p?.stock;
  const isAvailable = currentStock > 0;

  const displayMrp = useMemo(() => {
    if (!p) return 0;
    let base;
    if (!Array.isArray(p.variants) || p.variants.length === 0) {
      base = safeNum(p.mrp ?? p.originalStorePrice ?? p.price ?? 0);
    } else {
      const av = p.variants.filter(v => v.isActive !== false && safeNum(v.originalStorePrice ?? v.price ?? 0) > 0);
      if (av.length === 0) { base = safeNum(p.mrp ?? p.originalStorePrice ?? p.price ?? 0); }
      else {
        const minVar = av.reduce((a, b) => safeNum(a.originalStorePrice ?? a.price ?? 0) < safeNum(b.originalStorePrice ?? b.price ?? 0) ? a : b);
        base = safeNum(minVar?.mrp ?? p.mrp ?? 0);
      }
    }
    return base;
  }, [p, minPrice]);

  const discount = displayMrp > minPrice ? Math.round(((displayMrp - minPrice) / displayMrp) * 100) : 0;
  const totalStock = p && Array.isArray(p.variants) && p.variants.length > 0
    ? p.variants.filter(v => v.isActive !== false).reduce((sum, v) => sum + (v.stock || 0), 0)
    : (p?.stock || 0);

  const stockStRaw = getStockStatus(currentStock ?? totalStock);
  const stockSt = { ...stockStRaw, text: String(stockStRaw.text || '').includes('Only') ? 'Limited Stock' : stockStRaw.text };

  const canAddToCart =
    (variantAttrs.length === 0 || (variantAttrs.every(attr => !!selected[attr.toLowerCase().trim()]) && !!matchedVariant)) &&
    isAvailable &&
    (!deliveryInfo || deliveryInfo.serviceable);

  const hasHighlights = p && Array.isArray(p.highlights) && p.highlights.length > 0;
  const hasSpecifications = p && Array.isArray(p.specifications) && p.specifications.length > 0;
  const hasDescription = p?.description?.length > 0;

  const imgs = useMemo(() => {
    if (matchedVariant?.images?.length > 0) return matchedVariant.images;
    return Array.isArray(p?.images) ? p.images : [];
  }, [p, matchedVariant]);

  const currentImgUrl = useMemo(() => {
    if (!imgs || imgs.length === 0) return '';
    const imgObj = imgs[activeImg] || imgs[0];
    return imgObj ? getImageUrl(imgObj, 800) : '';
  }, [imgs, activeImg]);

  const previewImgUrl = useMemo(() => {
    if (!imgs || imgs.length === 0) return '';
    const imgObj = imgs[activeImg] || imgs[0];
    return imgObj ? getImageUrl(imgObj, 400) : '';
  }, [imgs, activeImg]);

  const prevImgUrlRef = useRef('');

  useEffect(() => {
    if (!currentImgUrl) {
      setImgLoading(false);
      return;
    }
    if (prevImgUrlRef.current === currentImgUrl) return;
    prevImgUrlRef.current = currentImgUrl;

    const probe = new Image();
    probe.src = currentImgUrl;
    if (probe.complete && probe.naturalWidth > 0) {
      setImgLoading(false);
    } else {
      setImgLoading(true);
      probe.onload = () => setImgLoading(false);
      probe.onerror = () => setImgLoading(false);
    }
  }, [currentImgUrl]);

  // Preload remaining gallery images for instantaneous switching
  useEffect(() => {
    if (Array.isArray(imgs) && imgs.length > 1) {
      imgs.slice(1, 6).forEach(img => {
        const u = getImageUrl(img, 800);
        if (u) {
          const pre = new Image();
          pre.src = u;
        }
      });
    }
  }, [imgs]);

  const touchImgRef = useRef({ x0: 0, y0: 0, active: false });
  const skipMainImgClickRef = useRef(false);
  const onMainImgTouchStart = useCallback((e) => {
    if (imgs.length <= 1) return;
    const t = e.touches[0];
    touchImgRef.current = { x0: t.clientX, y0: t.clientY, active: true };
  }, [imgs.length]);
  const onMainImgTouchEnd = useCallback((e) => {
    if (!touchImgRef.current.active || imgs.length <= 1) return;
    touchImgRef.current.active = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchImgRef.current.x0;
    const dy = t.clientY - touchImgRef.current.y0;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
    skipMainImgClickRef.current = true;
    window.setTimeout(() => { skipMainImgClickRef.current = false; }, 450);
    if (dx < 0) setActiveImg(i => Math.min(imgs.length - 1, i + 1));
    else setActiveImg(i => Math.max(0, i - 1));
  }, [imgs.length]);
  const onMainImgTouchCancel = useCallback(() => { touchImgRef.current.active = false; }, []);
  const onMainImgClick = useCallback(() => { if (skipMainImgClickRef.current) return; setLightbox(true); }, []);

  useEffect(() => {
    if (user?.savedAddresses && user.savedAddresses.length > 0) {
      const def = user.savedAddresses.find(a => a.isDefault) || user.savedAddresses[0];
      setSelectedAddress(def);
      if (def?.pincode) { setPincode(def.pincode); checkDeliveryImpl(def.pincode); }
    } else if (user?.address) {
      const m = user.address.match(/\b(\d{6})\b/);
      if (m) { setPincode(m[1]); checkDeliveryImpl(m[1]); }
    }
  }, [user?.savedAddresses, user?.address]);

  useEffect(() => {
    if (pincode.length === 6) checkDeliveryImpl(pincode);
  }, [currentPrice, minPrice, pincode]);

  const checkDeliveryImpl = async (code, weight = (p?.weight || 500) / 1000, orderAmount = currentPrice || minPrice) => {
    if (code.length !== 6) return;
    setCheckingDelivery(true);
    try {
      const serviceRes = await api.get(`/api/shipping/check-pincode`, { params: { pincode: code, order_amount: orderAmount, store_id: p?.store?._id || p?.store } });
      const [prepaidCalcRes, codCalcRes] = await Promise.all([
        api.post(`/api/shipping/calculate`, { destination_pin: code, weight, order_amount: orderAmount, payment_method: 'prepaid', store_id: p?.store?._id || p?.store }),
        api.post(`/api/shipping/calculate`, { destination_pin: code, weight, order_amount: orderAmount, payment_method: 'cod', store_id: p?.store?._id || p?.store })
      ]);
      const eta = serviceRes.data.eta || 3;
      const now = new Date();
      const addDays = (d, n) => { const x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; };
      setDeliveryInfo({
        serviceable: serviceRes.data.delivery_available,
        codAvailable: serviceRes.data.cod_available,
        message: serviceRes.data.delivery_available ? 'Delivery available' : 'Not available',
        etaStart: addDays(now, eta),
        etaEnd: addDays(now, eta + 2),
        deliveryCharge: Math.ceil(Number(prepaidCalcRes.data.delivery_charge || 0)),
        codCharge: Math.ceil(Number(codCalcRes.data.cod_charge || 0)),
        codFinalCharge: Math.ceil(Number(codCalcRes.data.final_charge || 0)),
        isFreeDelivery: Math.ceil(Number(prepaidCalcRes.data.final_charge || 0)) === 0
      });
    } catch {
      const now = new Date();
      const addDays = (d, n) => { const x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; };
      const isFree = (currentPrice || minPrice) >= freeDeliveryAbove;
      const amt = currentPrice || minPrice;
      const codCharge = codConfig.activeDeliveryChannel === 'DELHIVERY'
        ? Math.min(Math.max(Math.ceil(amt * (codConfig.delhiveryCodFeePercent || 5) / 100), codConfig.delhiveryCodFeeMin || 40), codConfig.delhiveryCodFeeMax || 100)
        : Math.ceil(codConfig.shadowfaxCodFee || 9);
      setDeliveryInfo({ serviceable: true, message: 'Delivery available', etaStart: addDays(now, 3), etaEnd: addDays(now, 5), deliveryCharge: 85, codCharge, codFinalCharge: 85 + codCharge, isFreeDelivery: isFree });
    } finally { setCheckingDelivery(false); }
  };

  const checkDelivery = (e) => { e?.preventDefault(); checkDeliveryImpl(pincode); };

  useEffect(() => {
    if (p) setError(null);
    if (queryError) {
      const msg = queryError?.response?.data?.error || queryError.message || 'Product not found';
      setError(msg === 'not_found' ? 'This product is no longer available.' : msg);
    }
  }, [p, queryError]);

  useEffect(() => {
    if (!p) return;
    if (!Array.isArray(p.variants) || !p.variants.length) { setActiveVariant(null); return; }
    const params = new URLSearchParams(location.search);
    const initialSelected = {};
    let hasParams = false;
    variantAttrs.forEach(attr => {
      const lowAttr = attr.toLowerCase().trim();
      const val = params.get(lowAttr);
      if (val) { initialSelected[lowAttr] = val; hasParams = true; }
    });
    if (hasParams) { setSelected(initialSelected); return; }
    if (Object.keys(selected).length === 0) {
      const bestVariant = [...p.variants].filter(v => v.isActive !== false).sort((a, b) => (b.stock || 0) - (a.stock || 0))[0];
      if (bestVariant) {
        if (variantAttrs.length === 1 && variantAttrs[0] === 'Option') setSelected({ option: bestVariant.sku || bestVariant._id });
        else setSelected(normalizeAttrs(bestVariant.attributes, bestVariant.sku));
      }
    }
  }, [p, variantAttrs]);

  useEffect(() => {
    if (!p) return;
    const params = new URLSearchParams(location.search);
    let changed = false;
    Object.entries(selected).forEach(([k, v]) => { if (v && params.get(k) !== v) { params.set(k, v); changed = true; } });
    const selectedKeys = Object.keys(selected);
    Array.from(params.keys()).forEach(pk => { if (!selectedKeys.includes(pk)) { params.delete(pk); changed = true; } });
    if (changed) navigate({ search: params.toString() }, { replace: true });
  }, [selected, p, navigate, location.search]);

  useEffect(() => {
    if (!p) return;
    if (!Array.isArray(p.variants) || !p.variants.length) { setActiveVariant(null); return; }
    const v = p.variants.find(v => {
      if (v.isActive === false) return false;
      const vAttrs = normalizeAttrs(v.attributes, v.sku, p.attributes);
      return variantAttrs.every(k => {
        const lk = k.toLowerCase().trim();
        const val = selected[lk];
        if (!val) return true;
        return String(vAttrs[lk] || '').toLowerCase() === String(val || '').toLowerCase();
      });
    }) || null;
    if (!v && Object.keys(selected).length > 0) {
      let currentMatch = null;
      for (let i = variantAttrs.length; i > 0; i--) {
        const subAttrs = variantAttrs.slice(0, i);
        const partialMatch = p.variants.find(vx => {
          if (vx.isActive === false) return false;
          const vxAttrs = normalizeAttrs(vx.attributes, vx.sku, p.attributes);
          return subAttrs.every(k => {
            const lk = k.toLowerCase().trim();
            return String(vxAttrs[lk] || '').toLowerCase() === String(selected[lk] || '').toLowerCase();
          });
        });
        if (partialMatch) { currentMatch = partialMatch; break; }
      }
      if (currentMatch) { setSelected(normalizeAttrs(currentMatch.attributes, currentMatch.sku)); return; }
    }
    setActiveVariant(v);
    if (v) setActiveImg(0);
  }, [selected, p, variantAttrs]);

  useEffect(() => {
    if (!p) return;
    setSEO(p.name + ' | SmartOdisha', 'Buy ' + p.name + ' at best prices with fast delivery across Odisha.');
    const cleanup = injectJsonLd({
      '@context': 'https://schema.org/', '@type': 'Product', name: p.name,
      brand: { '@type': 'Brand', name: p.brand?.name || p.brand || 'SmartOdisha' },
      image: (p.images || []).map(i => i.url), category: p.category?.name || p.category || 'General',
      offers: { '@type': 'Offer', priceCurrency: 'INR', price: String(p.price || 0), availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url: window.location.origin + '/products/' + (p.slug || p._id) },
      aggregateRating: { '@type': 'AggregateRating', ratingValue: String(p.ratingAvg || 0), reviewCount: String(p.ratingCount || 0) }
    });
    return cleanup;
  }, [p]);

  const variantOpts = (key) => {
    const set = new Set();
    const lowKey = key.toLowerCase().trim();
    if (lowKey === 'option' && Array.isArray(p?.variants)) {
      p.variants.forEach(v => { if (v.isActive !== false) set.add(v.sku || v._id); });
      return sortVariantValues(lowKey, Array.from(set));
    }
    const attrEntry = (p?.attributes || []).find(a => a.split(':')[0]?.toLowerCase().trim() === lowKey);
    if (attrEntry) { const vals = attrEntry.split(':')[1]?.split(',').filter(Boolean) || []; vals.forEach(v => set.add(v.trim())); }
    if (p?.variants?.length) {
      p.variants.forEach(v => {
        if (v.isActive === false) return;
        const vAttrs = normalizeAttrs(v.attributes, v.sku, p.attributes);
        Object.entries(vAttrs).forEach(([vk, vv]) => { if (vk.toLowerCase().trim() === lowKey && vv) set.add(vv.trim()); });
      });
    }
    return sortVariantValues(lowKey, Array.from(set));
  };

  const isOptExists = (key, val) => {
    if (!p?.variants?.length) return true;
    const lowKey = key.toLowerCase().trim();
    if (lowKey === 'option') return p.variants.some(v => v.isActive !== false && (v.sku === val || v._id === val));
    return p.variants.some(v => {
      if (v.isActive === false) return false;
      const vAttrs = normalizeAttrs(v.attributes, v.sku, p.attributes);
      return Object.entries(vAttrs).some(([vk, vv]) => vk.toLowerCase().trim() === lowKey && String(vv || '').toLowerCase().trim() === String(val || '').toLowerCase().trim());
    });
  };

  const isOptInStock = (key, val) => {
    if (!p?.variants?.length) return (p?.stock || 0) > 0;
    const lowKey = key.toLowerCase().trim();
    if (lowKey === 'option') return p.variants.some(v => v.isActive !== false && (v.stock || 0) > 0 && (v.sku === val || v._id === val));
    const otherSelections = { ...selected };
    delete otherSelections[lowKey];
    return p.variants.some(v => {
      if (v.isActive === false || (v.stock || 0) <= 0) return false;
      const vAttrs = normalizeAttrs(v.attributes, v.sku, p.attributes);
      let matchVal = false;
      Object.entries(vAttrs).forEach(([vk, vv]) => {
        if (vk.toLowerCase().trim() === lowKey && String(vv || '').toLowerCase().trim() === String(val || '').toLowerCase().trim()) matchVal = true;
      });
      if (matchVal) {
        return Object.entries(otherSelections).every(([ok, ov]) => {
          if (!ov) return true;
          let matchOther = false;
          Object.entries(vAttrs).forEach(([vk, vv]) => {
            if (vk.toLowerCase().trim() === ok.toLowerCase().trim() && String(vv || '').toLowerCase().trim() === String(ov || '').toLowerCase().trim()) matchOther = true;
          });
          return matchOther;
        });
      }
      return false;
    });
  };

  const isOptEnabled = (key, val) => isOptExists(key, val);

  const handleAddToCart = async () => {
    if (!isAuthenticated) { navigate('/login', { state: { from: location.pathname + location.search } }); return; }
    if (variantAttrs.length > 0 && !matchedVariant) { notify('Please select all options', 'error'); return; }
    if (matchedVariant && matchedVariant.stock <= 0) { notify('This variant is out of stock', 'error'); return; }
    const ok = await addToCart({ ...p, minOrderQty: 1 }, matchedVariant || undefined);
    if (ok) {
      await refreshCart();
      try {
        const { data } = await api.get('/api/recommendations/frequently-bought/' + p._id);
        const filtered = (data || []).filter(item => (item._id || item.id) !== p._id);
        setRecItems(filtered);
        if (filtered.length > 0) setRecOpen(true);
      } catch { }
    }
  };

  const handleBuyNow = async () => {
    if (!isAuthenticated) { navigate('/login', { state: { from: location.pathname + location.search } }); return; }
    if (variantAttrs.length > 0 && !matchedVariant) { notify('Please select all options', 'error'); return; }
    const availStock = matchedVariant ? Number(matchedVariant.stock ?? 0) : Number(p?.stock ?? 0);
    if (availStock <= 0) { notify('This product is out of stock', 'error'); return; }

    setBuyNowLoading(true);
    try {
      const unitBasePrice = matchedVariant
        ? Number(matchedVariant.price ?? p.price ?? 0)
        : Number(p.price ?? 0);
      const unitMrp = matchedVariant
        ? Number(matchedVariant.mrp ?? p.mrp ?? unitBasePrice)
        : Number(p.mrp ?? unitBasePrice);

      const directBuyItem = {
        _id: p._id,
        productId: p,
        name: p.name,
        variantSku: matchedVariant?.sku || undefined,
        attributes: matchedVariant?.attributes || undefined,
        price: unitBasePrice,
        mrp: unitMrp,
        image: matchedVariant?.images?.[0] || p.images?.[0] || null,
        images: matchedVariant?.images?.length ? matchedVariant.images : (p.images || []),
        quantity: 1,
        stock: availStock,
        minOrderQty: 1,
        weight: Number(matchedVariant?.weight || p.weight || 500),
        length: Number(matchedVariant?.length || p.length || 10),
        width: Number(matchedVariant?.width || p.width || 10),
        height: Number(matchedVariant?.height || p.height || 10),
        store: p.store,
        bulkTiers: p.bulkTiers || [],
        bulkDiscountQuantity: p.bulkDiscountQuantity,
        bulkDiscountPriceReduction: p.bulkDiscountPriceReduction
      };

      sessionStorage.setItem('directBuyItems', JSON.stringify([directBuyItem]));
      await new Promise((resolve) => setTimeout(resolve, 400));
      navigate('/order', { state: { directBuyItems: [directBuyItem], isDirectBuy: true } });
    } catch {
      notify('Unable to start direct checkout. Please try again.', 'error');
    } finally {
      setBuyNowLoading(false);
    }
  };

  const getProductShareUrl = () => {
    return window.location.origin + '/products/' + (p?.slug || p?._id || idOrSlug);
  };

  const handleShare = async (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const shareUrl = getProductShareUrl();
    const shareData = {
      title: p?.name || 'SmartOdisha',
      text: `Check out ${p?.name || 'this product'} on SmartOdisha!`,
      url: shareUrl,
    };

    if (navigator.share && /mobile|android|iphone|ipad/i.test(navigator.userAgent || '')) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          setShareModalOpen(true);
        }
      }
    } else {
      setShareModalOpen(true);
    }
  };

  const handleCopyLink = async () => {
    try {
      const shareUrl = getProductShareUrl();
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      notify('Product link copied to clipboard!', 'success');
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      notify('Failed to copy link', 'error');
    }
  };

  if (loading) return (
    <div className="pd-loading">
      <LoadingSpinner text="Loading product..." />
    </div>
  );

  if (error) return (
    <div className="pd-error">
      <div className="pd-error-card">
        <div className="pd-error-emoji">😔</div>
        <h2 className="pd-error-h">Not Found</h2>
        <p className="pd-error-p">{error}</p>
        <Link to="/products" className="pd-error-btn">← Back to Products</Link>
      </div>
    </div>
  );

  if (!p) return null;

  const displayPrice = Math.round(currentPrice || minPrice || 0);
  const displayMrpRounded = Math.round(currentMrp || displayMrp || 0);
  const stockClass = !isAvailable ? 'out' : (stockSt.text === 'Limited Stock' ? 'low' : 'in');
  const stockLabel = !isAvailable ? 'Out of Stock' : (stockSt.text === 'Limited Stock' ? 'Limited Stock — Order Soon' : 'In Stock');

  const defaultTab = hasHighlights ? 'highlights' : hasDescription ? 'description' : 'specs';

  return (
    <div className="pd">
      <style>{STYLES}</style>

      {/* ── Mobile Topbar ── */}
      <div className="pd-nav">
        <motion.button className="pd-nav-back" onClick={() => navigate(-1)} whileTap={{ scale: 0.9 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
        </motion.button>
        <span className="pd-nav-title">{p.name}</span>
        <div className="pd-nav-actions">
          <motion.button className="pd-nav-btn" onClick={handleShare} title="Share" whileTap={{ scale: 0.9 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z"/></svg>
          </motion.button>
          <motion.button
            className={`pd-nav-btn ${isInWishlist(p._id || p.id) ? 'active' : ''}`}
            onClick={() => isInWishlist(p._id || p.id) ? removeFromWishlist(p._id || p.id) : addToWishlist({ ...p, id: p._id || p.id })}
            whileTap={{ scale: 0.9 }}
          >
            {isInWishlist(p._id || p.id)
              ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
              : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
            }
          </motion.button>
        </div>
      </div>

      {/* ── Desktop Breadcrumb ── */}
      <nav className="pd-bc">
        <Link to="/">Home</Link>
        <span className="pd-bc-sep">›</span>
        <Link to="/products">Products</Link>
        {p.category && (
          <>
            <span className="pd-bc-sep">›</span>
            <Link to={`/products?category=${p.category._id || p.category}`}>{p.category.name || p.category}</Link>
          </>
        )}
        <span className="pd-bc-sep">›</span>
        <span style={{ color: 'var(--ink2)', maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
      </nav>

      {/* ── Main Grid ── */}
      <div className="pd-main">

        {/* ── LEFT: Gallery ── */}
        <div className="pd-left-col">
          <div className="pd-gallery">
            <div
              className="pd-stage"
              onTouchStart={onMainImgTouchStart}
              onTouchEnd={onMainImgTouchEnd}
              onTouchCancel={onMainImgTouchCancel}
              onClick={onMainImgClick}
            >
              {discount > 0 && <div className="pd-badge-off">{discount}% OFF</div>}



              {imgLoading && <div className="pd-img-skeleton" />}
              {imgLoading && previewImgUrl && (
                <img
                  src={previewImgUrl}
                  alt=""
                  aria-hidden="true"
                  className="pd-stage-img"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    filter: 'blur(10px)',
                    opacity: 0.6,
                    transform: 'scale(1.02)',
                    pointerEvents: 'none'
                  }}
                />
              )}
              {currentImgUrl ? (
                <img
                  key={currentImgUrl}
                  ref={(el) => {
                    if (el && el.complete && el.naturalWidth > 0 && imgLoading) {
                      setImgLoading(false);
                    }
                  }}
                  src={currentImgUrl}
                  alt={p.name}
                  className="pd-stage-img"
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  onLoad={() => setImgLoading(false)}
                  onError={() => setImgLoading(false)}
                  style={{
                    opacity: imgLoading ? 0.3 : 1,
                    filter: imgLoading ? 'blur(2px)' : 'none',
                    transition: 'opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1), filter 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                  }}
                />
              ) : (
                <div className="pd-stage-no-img">
                  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="0.8"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="m9 12 2 2 4-4"/></svg>
                </div>
              )}

              <div className="pd-stage-badge-zoom">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
                Click to Zoom
              </div>
            </div>

            {imgs.length > 1 && (
              <div className="pd-dots">
                {imgs.map((_, i) => (
                  <button key={i} className={`pd-dot ${i === activeImg ? 'on' : ''}`} onClick={() => setActiveImg(i)} />
                ))}
              </div>
            )}

            {imgs.length > 1 && (
              <div className="pd-thumbs">
                {imgs.map((img, i) => (
                  <button key={i} className={`pd-thumb ${i === activeImg ? 'on' : ''}`} onClick={() => setActiveImg(i)}>
                    <img src={getImageUrl(img, 200)} alt={`${p.name} ${i + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT: Info ── */}
        <div className="pd-right-col">

          {/* ─ Product Info Card ─ */}
          <div className="pd-card">
            <div className="pd-card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
                <div style={{ flex: 1 }}>
                  {p.brand && <div className="pd-brand-strip">{p.brand.name || p.brand}</div>}
                  <h1 className="pd-title">{p.name}</h1>
                </div>
                <div className="pd-head-actions">
                  <button
                    type="button"
                    className="pd-btn-action"
                    onClick={handleShare}
                    title="Share Product"
                  >
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="18" cy="5" r="3"></circle>
                      <circle cx="6" cy="12" r="3"></circle>
                      <circle cx="18" cy="19" r="3"></circle>
                      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={`pd-btn-action ${isInWishlist(p._id || p.id) ? 'active' : ''}`}
                    onClick={() => isInWishlist(p._id || p.id) ? removeFromWishlist(p._id || p.id) : addToWishlist({ ...p, id: p._id || p.id })}
                    title="Wishlist"
                  >
                    {isInWishlist(p._id || p.id)
                      ? <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                      : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                    }
                  </button>
                </div>
              </div>

              <div className="pd-meta">
                {(p.ratingAvg || p.ratingCount) ? (
                  <div className="pd-rating">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    {Number(p.ratingAvg || 4.3).toFixed(1)}
                  </div>
                ) : null}
                {p.ratingCount ? <span className="pd-rating-ct">{p.ratingCount} ratings</span> : null}
                <span className="pd-assured">✓ Assured</span>
                <button
                  type="button"
                  className="pd-meta-share"
                  onClick={handleShare}
                  title="Share with friends"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="18" cy="5" r="3"></circle>
                    <circle cx="6" cy="12" r="3"></circle>
                    <circle cx="18" cy="19" r="3"></circle>
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                  </svg>
                  Share
                </button>
              </div>

              <div className="pd-price-block">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div className="pd-price-lbl">Special Price</div>
                  {displayMrpRounded > displayPrice && (
                    <span style={{ fontSize: '11.5px', fontWeight: '800', color: '#15803d', background: '#dcfce7', padding: '2px 8px', borderRadius: '6px' }}>
                      Save ₹{(displayMrpRounded - displayPrice).toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
                <div className="pd-price-row">
                  <span className="pd-price">₹{displayPrice.toLocaleString('en-IN')}</span>
                  {displayMrpRounded > displayPrice && (
                    <>
                      <span className="pd-price-mrp">₹{displayMrpRounded.toLocaleString('en-IN')}</span>
                      <span className="pd-save">{discount}% off</span>
                    </>
                  )}
                </div>
                <div className="pd-tax">
                  {!isAvailable
                    ? 'Inclusive of all taxes · Currently unavailable for purchase'
                    : (p.gst > 0 ? `Inclusive of ${p.gst}% GST` : 'Inclusive of all taxes · Free Delhivery Shipping')}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div className={`pd-stock ${stockClass}`}>
                  <span className="pd-stock-dot" />
                  {stockLabel}
                </div>
              </div>

              <div className="pd-trust-badges">
                <div className="pd-trust-item">
                  <div className="pd-trust-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                  </div>
                  <div className="pd-trust-text">100% Authentic Quality</div>
                </div>
                <div className="pd-trust-item">
                  <div className="pd-trust-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
                  </div>
                  <div className="pd-trust-text">Delhivery Express Dispatch</div>
                </div>
                <div className="pd-trust-item">
                  <div className="pd-trust-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
                  </div>
                  <div className="pd-trust-text">7 Days Easy Return</div>
                </div>
                <div className="pd-trust-item">
                  <div className="pd-trust-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  </div>
                  <div className="pd-trust-text">Secure UPI & COD</div>
                </div>
              </div>
            </div>
          </div>

          {/* ─ Seller Card ─ */}
          {p.store && (
            <div className="pd-card">
              <div className="pd-seller-inner">
                <div className="pd-seller-left">
                  <div className="pd-seller-av">
                    {p.store.image
                      ? <img src={getImageUrl(p.store.image, 100)} alt={p.store.name} />
                      : p.store.sellerAvatar
                      ? <img src={getImageUrl(p.store.sellerAvatar, 100)} alt={p.store.name} />
                      : '🏪'
                    }
                  </div>
                  <div className="pd-seller-info">
                    <div className="pd-seller-lbl">Sold by</div>
                    <div className="pd-seller-name">{p.store.name}</div>
                    {p.store.ratingAvg && (
                      <div className="pd-seller-rating">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                        {Number(p.store.ratingAvg).toFixed(1)}
                      </div>
                    )}
                  </div>
                </div>
                <Link to={`/products?store=${p.store._id || p.store.id}`} className="pd-seller-btn">
                  Visit Store
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
                </Link>
              </div>
            </div>
          )}

          {/* ─ Variants Card ─ */}
          {variantAttrs.length > 0 && (
            <div className="pd-card">
              <div className="pd-var-section">
                <div className="pd-dlabel">Select Options</div>
                <div className="pd-var-row">
                  {variantAttrs.map((attr, attrIdx) => {
                    const lowAttr = attr.toLowerCase().trim();
                    const opts = variantOpts(attr);
                    const isColor = isColorAttributeName(lowAttr);
                    const selectedVal = selected[lowAttr];
                    const selectedDisplay = selectedVal
                      ? (isColor ? formatColorDisplayName(selectedVal) : String(selectedVal))
                      : '';
                    return (
                      <div key={attrIdx}>
                        <div className="pd-var-lbl">
                          {attr.toUpperCase()}{selectedDisplay && <span>: {selectedDisplay.toUpperCase()}</span>}
                        </div>
                        <div className="pd-chips">
                          {opts.map((optVal, optIdx) => {
                            const exists = isOptExists(attr, optVal);
                            const inStock = isOptInStock(attr, optVal);
                            const isOn = selected[lowAttr]?.toLowerCase() === String(optVal).toLowerCase();
                            
                            if (isColor) {
                              const colorMeta = parseColorValue(optVal);
                              return (
                                <button
                                  key={optIdx}
                                  className={`pd-color-swatch${isOn ? ' on' : ''}${!inStock ? ' oos' : ''}${!exists ? ' disabled' : ''}`}
                                  onClick={() => exists && setSelected(s => ({ ...s, [lowAttr]: String(optVal) }))}
                                  disabled={!exists}
                                  title={`${colorMeta.label.toUpperCase()}${!inStock ? ' (Out of Stock)' : ''}`}
                                  aria-label={colorMeta.label}
                                >
                                  <span
                                    className="pd-color-swatch-inner"
                                    style={{ background: colorMeta.cssBackground }}
                                  />
                                  {!inStock && <span className="pd-swatch-oos-line" />}
                                </button>
                              );
                            } else {
                              return (
                                <button
                                  key={optIdx}
                                  className={`pd-chip-card${isOn ? ' on' : ''}${!inStock ? ' oos' : ''}${!exists ? ' disabled' : ''}`}
                                  onClick={() => exists && setSelected(s => ({ ...s, [lowAttr]: String(optVal) }))}
                                  disabled={!exists}
                                  title={!inStock ? 'Out of Stock' : undefined}
                                >
                                  <span>{String(optVal).toUpperCase()}</span>
                                  {!inStock && <span className="pd-chip-oos-tag">Sold Out</span>}
                                </button>
                              );
                            }
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ─ Delivery Card ─ */}
          <div className="pd-card">
            <div className="pd-del-body">
              <div className="pd-dlabel">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: '8px' }}><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
                Delivery & Services
              </div>

              {user?.savedAddresses?.length > 0 ? (
                <div className="pd-addr-card">
                  <div className="pd-addr-top">
                    <span className="pd-addr-lbl2">Deliver to</span>
                    <div className="pd-addr-val" style={{ marginTop: '4px' }}>
                      {selectedAddress?.fullName} · {selectedAddress?.city} — {selectedAddress?.pincode}
                    </div>
                  </div>
                  <button
                    className="pd-addr-change"
                    onClick={() => {
                      if (!selectedAddress) return;
                      const idx = user.savedAddresses.findIndex(a => a._id === selectedAddress._id);
                      const next = user.savedAddresses[(idx + 1) % user.savedAddresses.length];
                      setSelectedAddress(next);
                      if (next?.pincode) { setPincode(next.pincode); checkDeliveryImpl(next.pincode); }
                    }}
                  >
                    Change
                  </button>
                </div>
              ) : (
                <form className="pd-pin-row" onSubmit={checkDelivery}>
                  <input
                    type="text"
                    value={pincode}
                    onChange={e => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit pincode"
                    className="pd-pin-input"
                  />
                  <button type="submit" className="pd-pin-btn" disabled={checkingDelivery || pincode.length !== 6}>
                    {checkingDelivery ? 'Checking...' : 'Check'}
                  </button>
                </form>
              )}

              {!isAvailable ? (
                <div className="pd-del-result out-of-stock">
                  <div className="pd-del-eta" style={{ color: '#dc2626' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="15" y1="9" x2="9" y2="15" />
                      <line x1="9" y1="9" x2="15" y2="15" />
                    </svg>
                    Currently Out of Stock
                  </div>
                  <div className="pd-del-details" style={{ color: '#64748b' }}>
                    {deliveryInfo?.serviceable
                      ? `Delivery to ${pincode || selectedAddress?.pincode || 'your location'} is supported, but this item is currently unavailable.`
                      : 'Estimated delivery dates will be available once this item is back in stock.'}
                  </div>
                </div>
              ) : deliveryInfo ? (
                <div className={`pd-del-result ${deliveryInfo.serviceable ? 'ok' : 'fail'}`}>
                  {deliveryInfo.serviceable ? (
                    <div>
                      <div className="pd-del-eta">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                        Delivery by {deliveryInfo.etaStart?.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} – {deliveryInfo.etaEnd?.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </div>
                      <div className="pd-del-details">
                        {deliveryInfo.codAvailable ? '✓ Cash on Delivery available' : '✗ Cash on Delivery not available'}
                        {deliveryInfo.deliveryCharge > 0 ? ` · Delivery Charge: ₹${Math.ceil(Number(deliveryInfo.deliveryCharge || 0))}` : ' · Free Delivery'}
                      </div>
                    </div>
                  ) : (
                    <div className="pd-del-eta" style={{ color: 'var(--red)' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                      {deliveryInfo.message || 'Not deliverable to this pincode'}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          {/* ─ Highlights / Description / Specs ─ */}
          {(hasHighlights || hasDescription || hasSpecifications) && (
            <div className="pd-card">
              <div className="pd-tabs-wrap">
                <div className="pd-tabs">
                  {hasHighlights && <button className={`pd-tab${activeTab === 'highlights' ? ' on' : ''}`} onClick={() => setActiveTab('highlights')}>Highlights</button>}
                  {hasDescription && <button className={`pd-tab${activeTab === 'description' ? ' on' : ''}`} onClick={() => setActiveTab('description')}>Description</button>}
                  {hasSpecifications && <button className={`pd-tab${activeTab === 'specs' ? ' on' : ''}`} onClick={() => setActiveTab('specs')}>Specs</button>}
                </div>
              </div>

              <div className="pd-tab-body" style={{ position: 'relative', overflow: 'hidden' }}>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {activeTab === 'highlights' && hasHighlights && (
                      <ul className="pd-highlights">
                        {p.highlights.map((h, i) => (
                          <li key={i} className="pd-hi">
                            <svg className="pd-hi-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 6L9 17l-5-5"/></svg>
                            {h}
                          </li>
                        ))}
                      </ul>
                    )}

                    {activeTab === 'description' && hasDescription && (
                      <div>
                        <p
                          className="pd-desc"
                          style={descriptionExpanded ? {} : { display: '-webkit-box', WebkitLineClamp: 5, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}
                        >
                          {p.description}
                        </p>
                        {p.description.length > 280 && (
                          <button className="pd-readmore" onClick={() => setDescriptionExpanded(!descriptionExpanded)}>
                            {descriptionExpanded ? '▲ Less' : '▼ Read More'}
                          </button>
                        )}
                      </div>
                    )}

                    {activeTab === 'specs' && hasSpecifications && (
                      <table className="pd-specs">
                        <tbody>
                          {p.specifications.map((spec, i) => {
                            if (typeof spec === 'object' && spec !== null) {
                              return (
                                <tr key={i}>
                                  <td className="sk">{spec.key || spec.label}</td>
                                  <td className="sv">{spec.value || spec.val}</td>
                                </tr>
                              );
                            }
                            if (typeof spec === 'string') {
                              const parts = spec.split(':').map(s => s.trim());
                              if (parts.length === 2) return (
                                <tr key={i}>
                                  <td className="sk">{parts[0]}</td>
                                  <td className="sv">{parts[1]}</td>
                                </tr>
                              );
                            }
                            return null;
                          })}
                        </tbody>
                      </table>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* ─ Desktop CTA ─ */}
          <div className="pd-cta pd-desktop-cta">
            {!isAvailable ? (
              <button className="pd-btn-oos" disabled>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                </svg>
                Currently Out of Stock
              </button>
            ) : (
              <>
                <button className="pd-btn-cart" onClick={handleAddToCart} disabled={!canAddToCart}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
                  Add to Cart
                </button>
                <button className="pd-btn-buy" onClick={handleBuyNow} disabled={!canAddToCart || buyNowLoading}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10"/></svg>
                  {buyNowLoading ? 'Preparing…' : 'Buy Now'}
                </button>
              </>
            )}
          </div>

        </div>
      </div>

      {/* ── Recommendations ── */}
      {similarProducts.length > 0 && (
        <div className="pd-recs-wrap">
          <div className="pd-recs-hd">
            <h3 className="pd-recs-title">You May Also Like</h3>
            <div className="pd-recs-line" />
          </div>
          <div className="pd-recs-grid">
            {similarProducts.map((product, i) => (
              <ProductCard key={i} p={product} authed={isAuthenticated} />
            ))}
          </div>
        </div>
      )}

      {/* ── Lightbox ── */}
      {lightbox && currentImgUrl && (
        <div className="pd-lb" onClick={() => setLightbox(false)}>
          <button className="pd-lb-close" onClick={() => setLightbox(false)}>×</button>
          <img src={getImageUrl(imgs[activeImg] || imgs[0], 1200)} alt={p.name} onClick={e => e.stopPropagation()} />
        </div>
      )}

      {/* ── Mobile Sticky CTA ── */}
      <motion.div
        className="pd-sticky-cta"
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2, type: 'spring', stiffness: 300, damping: 25 }}
      >
        {!isAvailable ? (
          <div className="pd-mob-oos">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            Currently Out of Stock
          </div>
        ) : (
          <>
            <button className="pd-mob-cart" onClick={handleAddToCart} disabled={!canAddToCart}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
              Add to Cart
            </button>
            <button className="pd-mob-buy" onClick={handleBuyNow} disabled={!canAddToCart || buyNowLoading}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10"/></svg>
              {buyNowLoading ? 'Preparing…' : 'Buy Now'}
            </button>
          </>
        )}
      </motion.div>

      {/* ── Share Modal ── */}
      {shareModalOpen && (
        <div className="pd-share-modal-overlay" onClick={() => setShareModalOpen(false)}>
          <div className="pd-share-modal" onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: '#eef2ff', color: '#4f46e5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="18" cy="5" r="3"></circle>
                    <circle cx="6" cy="12" r="3"></circle>
                    <circle cx="18" cy="19" r="3"></circle>
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
                  </svg>
                </div>
                <div>
                  <h3 style={{ fontSize: 17, fontWeight: 700, color: '#0f172a', margin: 0 }}>Share this Product</h3>
                  <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>Share with friends, family or on social media</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                style={{
                  width: 32, height: 32, borderRadius: 8, border: 'none', background: '#f1f5f9',
                  color: '#64748b', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}
              >
                ×
              </button>
            </div>

            {/* Product Mini Preview */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 12, padding: 10,
              background: '#f8fafc', borderRadius: 14, border: '1px solid #e2e8f0', marginBottom: 20
            }}>
              <img
                src={getImageUrl(imgs[0] || p.images?.[0] || p.image, 120)}
                alt={p.name}
                style={{ width: 52, height: 52, objectFit: 'contain', borderRadius: 8, background: '#fff', padding: 2, border: '1px solid #e2e8f0' }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {p.name}
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#059669', marginTop: 2 }}>
                  ₹{displayPrice.toLocaleString('en-IN')}
                  {displayMrpRounded > displayPrice && (
                    <span style={{ fontSize: 11, color: '#94a3b8', textDecoration: 'line-through', marginLeft: 6 }}>
                      ₹{displayMrpRounded.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Share Buttons */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 20 }}>
              {/* WhatsApp */}
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`Check out ${p.name} on SmartOdisha: ${getProductShareUrl()}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                  padding: '12px 8px', borderRadius: 14, background: '#f0fdf4', border: '1px solid #bbf7d0',
                  textDecoration: 'none', transition: 'transform 0.15s, background 0.15s', cursor: 'pointer'
                }}
              >
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#22c55e', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
                  </svg>
                </div>
                <span style={{ fontSize: 11, fontWeight: 600, color: '#166534' }}>WhatsApp</span>
              </a>

              {/* Twitter / X */}
              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(`Check out ${p.name} on SmartOdisha!`)}&url=${encodeURIComponent(getProductShareUrl())}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                  padding: '12px 8px', borderRadius: 14, background: '#f8fafc', border: '1px solid #e2e8f0',
                  textDecoration: 'none', transition: 'transform 0.15s, background 0.15s', cursor: 'pointer'
                }}
              >
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                  </svg>
                </div>
                <span style={{ fontSize: 11, fontWeight: 600, color: '#334155' }}>X / Twitter</span>
              </a>

              {/* Facebook */}
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(getProductShareUrl())}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                  padding: '12px 8px', borderRadius: 14, background: '#eff6ff', border: '1px solid #bfdbfe',
                  textDecoration: 'none', transition: 'transform 0.15s, background 0.15s', cursor: 'pointer'
                }}
              >
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#1877f2', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                </div>
                <span style={{ fontSize: 11, fontWeight: 600, color: '#1e40af' }}>Facebook</span>
              </a>

              {/* Native / More */}
              <button
                type="button"
                onClick={async () => {
                  if (navigator.share) {
                    try {
                      await navigator.share({
                        title: p.name,
                        text: `Check out ${p.name} on SmartOdisha`,
                        url: getProductShareUrl()
                      });
                    } catch {}
                  } else {
                    handleCopyLink();
                  }
                }}
                style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                  padding: '12px 8px', borderRadius: 14, background: '#f8fafc', border: '1px solid #e2e8f0',
                  textDecoration: 'none', transition: 'transform 0.15s, background 0.15s', cursor: 'pointer'
                }}
              >
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#64748b', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="1"></circle>
                    <circle cx="19" cy="12" r="1"></circle>
                    <circle cx="5" cy="12" r="1"></circle>
                  </svg>
                </div>
                <span style={{ fontSize: 11, fontWeight: 600, color: '#334155' }}>More...</span>
              </button>
            </div>

            {/* Copy Link Field */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              background: '#f1f5f9', padding: '6px 8px 6px 14px', borderRadius: 12,
              border: '1px solid #e2e8f0'
            }}>
              <input
                type="text"
                readOnly
                value={getProductShareUrl()}
                style={{
                  flex: 1, border: 'none', background: 'transparent',
                  fontSize: 12.5, color: '#334155', outline: 'none',
                  textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden'
                }}
              />
              <button
                type="button"
                onClick={handleCopyLink}
                style={{
                  padding: '8px 14px', borderRadius: 8, border: 'none',
                  background: copiedLink ? '#15803d' : '#4f46e5',
                  color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 5,
                  transition: 'all 0.2s', flexShrink: 0
                }}
              >
                {copiedLink ? (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                    Copied!
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <RecommendationModal isOpen={recOpen} onClose={() => setRecOpen(false)} products={recItems} onAddToCart={handleAddToCart} />

      <AnimatePresence>
        {buyNowLoading && (
          <motion.div
            key="buynow-loader"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            style={{
              position: 'fixed', inset: 0, zIndex: 9999,
              background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}
          >
            <motion.div
              initial={{ scale: 0.85, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 24 }}
              style={{
                background: '#fff', borderRadius: 24, padding: '36px 32px 30px',
                width: 300, textAlign: 'center',
                boxShadow: '0 30px 80px rgba(79,70,229,0.35)'
              }}
            >
              <div style={{ width: 72, height: 72, margin: '0 auto 18px', position: 'relative' }}>
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1.1, ease: 'linear' }}
                  style={{
                    position: 'absolute', inset: 0, borderRadius: '50%',
                    border: '6px solid rgba(79,70,229,0.12)',
                    borderTopColor: '#4f46e5', borderRightColor: '#7c3aed'
                  }}
                />
                <motion.div
                  animate={{ scale: [1, 1.15, 1] }}
                  transition={{ repeat: Infinity, duration: 1.2 }}
                  style={{
                    position: 'absolute', inset: 0, display: 'flex',
                    alignItems: 'center', justifyContent: 'center', fontSize: 28
                  }}
                >⚡</motion.div>
              </div>
              <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>
                Preparing your order
              </div>
              <div style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.5 }}>
                Taking you to a secure checkout…
              </div>
              <div style={{ marginTop: 20, height: 4, borderRadius: 999, background: 'rgba(79,70,229,0.12)', overflow: 'hidden' }}>
                <motion.div
                  animate={{ x: ['-100%', '200%'] }}
                  transition={{ repeat: Infinity, duration: 1.4, ease: 'easeInOut' }}
                  style={{ width: '55%', height: '100%', borderRadius: 999, background: 'linear-gradient(90deg,#4f46e5,#7c3aed)' }}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}