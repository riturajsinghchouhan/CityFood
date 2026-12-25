import React, { useEffect } from "react"
import { Link, NavLink } from "react-router-dom"
import { ArrowLeft } from "lucide-react"

// Registered owner of the CityFood brand - shown on every public website page
export const COMPANY_LEGAL_NAME = "MAHLA SHAMSHER PADAM LLP"
export const COMPANY_LEGAL_TYPE = "a Limited Liability Partnership registered in India"

// Public website pages (kept outside the /food user app so the landing page never drops visitors into the app)
export const SITE_PAGES = [
  { label: "Terms of Service", path: "/terms-of-service" },
  { label: "Privacy Policy", path: "/privacy-policy" },
  { label: "Refund Policy", path: "/refund-policy" },
  { label: "Cancellation Policy", path: "/cancellation-policy" },
  { label: "Shipping Policy", path: "/shipping-policy" },
  { label: "Security", path: "/security" },
  { label: "Help & Support", path: "/help-support" },
]

export function SiteLegalNotice({ dark = true }) {
  const strong = dark ? "text-white" : "text-gray-900"
  const link = dark ? "hover:text-white" : "hover:text-gray-900"
  return (
    <div className={`text-[11px] sm:text-xs font-normal leading-relaxed space-y-2 ${dark ? "text-gray-400" : "text-gray-500"}`}>
      <p className={`font-semibold ${dark ? "text-gray-200" : "text-gray-800"}`}>
        © {new Date().getFullYear()} CityFood™. All Rights Reserved.
      </p>
      <p>
        CityFood is a brand owned and operated by <strong className={`font-bold ${strong}`}>{COMPANY_LEGAL_NAME}</strong>, {COMPANY_LEGAL_TYPE}.
      </p>
      <p>All trademarks, logos, brand names and content are the property of their respective owners.</p>
      <p>
        By using this website, you agree to our{" "}
        <Link to="/terms-of-service" className={`underline underline-offset-2 transition-colors ${link}`}>Terms of Service</Link>,{" "}
        <Link to="/privacy-policy" className={`underline underline-offset-2 transition-colors ${link}`}>Privacy Policy</Link>,{" "}
        Cookie Policy and Content Policy.
      </p>
    </div>
  )
}

export default function SiteLayout({ title, subtitle, icon: Icon, children }) {
  useEffect(() => {
    const target = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null
    if (target) target.scrollIntoView({ behavior: "smooth" })
    else window.scrollTo(0, 0)
    const prev = document.title
    if (title) document.title = `${title} | CityFood`
    return () => {
      document.title = prev
    }
  }, [title])

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa] text-gray-800 font-sans selection:bg-rose-500 selection:text-white">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-1">
            <span className="text-2xl sm:text-3xl font-black italic tracking-tighter text-gray-900 font-serif">CityFood</span>
            <span className="w-2 h-2 rounded-full bg-rose-500 self-end mb-1.5" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3.5 py-1.5 text-xs sm:text-sm font-bold text-gray-700 hover:border-rose-300 hover:text-rose-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>
        </div>
      </header>

      {/* Page title */}
      <section className="bg-gradient-to-b from-[#fff1f2] to-[#fafafa] border-b border-rose-100/60">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 flex items-center gap-4">
          {Icon && (
            <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 rounded-2xl bg-white border border-rose-100 shadow-sm flex items-center justify-center">
              <Icon className="w-6 h-6 sm:w-7 sm:h-7 text-[#e23744]" />
            </div>
          )}
          <div>
            <h1 className="text-2xl sm:text-4xl font-black text-gray-900 tracking-tight">{title}</h1>
            {subtitle && <p className="mt-1 text-sm sm:text-base text-gray-500">{subtitle}</p>}
          </div>
        </div>
      </section>

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">{children}</main>

      {/* Footer */}
      <footer className="bg-black text-gray-300 pt-10 pb-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <nav className="flex flex-wrap gap-x-5 gap-y-2 text-xs sm:text-sm mb-6" aria-label="Policies">
            {SITE_PAGES.map((p) => (
              <NavLink
                key={p.path}
                to={p.path}
                className={({ isActive }) => `transition-colors ${isActive ? "text-white font-bold" : "text-gray-400 hover:text-white"}`}
              >
                {p.label}
              </NavLink>
            ))}
          </nav>
          <div className="pt-6 border-t border-gray-800">
            <SiteLegalNotice />
          </div>
        </div>
      </footer>
    </div>
  )
}
