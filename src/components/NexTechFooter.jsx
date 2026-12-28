import React from 'react'
import nextechFavicon from '../assets/nextech-favicon.png'

/**
 * Clean, minimal attribution badge for the entry page footer.
 * Uses the official nextechinfo.com favicon mark and supports light/dark themes.
 */
export default function NexTechFooter({ theme = 'light', className = '' }) {
  const isDark = theme === 'dark'

  const pillClasses = isDark
    ? 'bg-slate-900/90 hover:bg-slate-800 border-slate-700/80 hover:border-indigo-400/50 text-slate-400 hover:text-slate-200 shadow-sm shadow-black/20'
    : 'bg-slate-50/90 hover:bg-white border-slate-200/90 hover:border-indigo-200 text-slate-500 hover:text-slate-700 shadow-sm shadow-slate-200/60'

  const brandTextClasses = isDark ? 'text-white' : 'text-slate-900'

  return (
    <div
      className={`pt-5 pb-[env(safe-area-inset-bottom)] flex justify-center ${className}`.trim()}
    >
      <a
        href="https://www.nextechinfo.com/"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Powered by NexTech"
        className={`group inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs transition-all duration-200 hover:-translate-y-0.5 ${pillClasses}`}
      >
        <img
          src={nextechFavicon}
          width="18"
          height="18"
          alt=""
          aria-hidden="true"
          className={`w-[18px] h-[18px] object-contain shrink-0 rounded-[4px] ${
            isDark ? 'bg-white/95 p-[1.5px]' : ''
          }`.trim()}
        />

        <span className="leading-none tracking-tight">
          <span className="font-medium">Powered by</span>{' '}
          <span className={`font-bold ${brandTextClasses}`}>NexTech</span>
        </span>

        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="opacity-65 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0"
        >
          <path d="M7 17L17 7" />
          <path d="M8 7h9v9" />
        </svg>
      </a>
    </div>
  )
}
