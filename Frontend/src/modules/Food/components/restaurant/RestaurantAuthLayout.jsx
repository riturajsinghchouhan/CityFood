import { Link } from "react-router-dom"
import { motion } from "framer-motion"
import { Headphones, ShieldCheck, Heart, ChefHat } from "lucide-react"
import { useAppLogo } from "@food/hooks/useAppLogo"
import { useCompanyName } from "@food/hooks/useCompanyName"
import logoNew from "@/assets/logo.png"

// Botanical Leaf Component (Matching realistic green basil leaves in reference image)
const BotanicalLeaf = ({ className = "w-8 h-8", rotate = 0, opacity = 0.9 }) => (
  <svg
    viewBox="0 0 64 64"
    className={className}
    style={{ transform: `rotate(${rotate}deg)`, opacity }}
  >
    <defs>
      <linearGradient id="leafGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#4ADE80" />
        <stop offset="45%" stopColor="#22C55E" />
        <stop offset="100%" stopColor="#15803D" />
      </linearGradient>
      <filter id="leafShadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="1" dy="3" stdDeviation="3" floodColor="#14532D" floodOpacity="0.25" />
      </filter>
    </defs>
    <path
      d="M12 52 C 16 32, 34 16, 56 10 C 52 30, 36 48, 12 52 Z"
      fill="url(#leafGrad)"
      filter="url(#leafShadow)"
    />
    <path
      d="M14 50 Q 32 30 52 14"
      stroke="#166534"
      strokeWidth="1.5"
      strokeLinecap="round"
      opacity="0.6"
      fill="none"
    />
    <path d="M26 38 Q 32 34 36 36" stroke="#166534" strokeWidth="1" strokeLinecap="round" opacity="0.4" fill="none" />
    <path d="M36 28 Q 42 24 46 26" stroke="#166534" strokeWidth="1" strokeLinecap="round" opacity="0.4" fill="none" />
  </svg>
)

// Shared shell for the restaurant login and OTP pages
export default function RestaurantAuthLayout({ children }) {
  const logoUrl = useAppLogo("restaurant_app") || "/logo.png" || logoNew
  const companyName = useCompanyName() || "CityFood"

  return (
    <div className="min-h-screen bg-[#FFF9F4] text-[#1e293b] flex justify-center items-center lg:items-stretch relative overflow-x-hidden font-['Poppins'] select-none">
      {/* iOS Keyboard Push-up Fix */}
      <style>{`
        @supports (-webkit-touch-callout: none) {
          body, html {
            height: -webkit-fill-available;
            overscroll-behavior-y: none;
          }
          .min-h-screen {
            min-height: -webkit-fill-available !important;
          }
          input:focus {
            scroll-margin-bottom: 50vh;
          }
        }
      `}</style>

      {/* Desktop-only brand panel (mobile keeps the curved banner below) */}
      <aside className="hidden lg:flex lg:w-1/2 xl:w-[55%] sticky top-0 h-screen flex-col justify-end overflow-hidden p-12 xl:p-16 text-white">
        <img
          src="/restaurant-banner.jpg"
          alt=""
          className="absolute inset-0 w-full h-full object-cover object-[75%_center]"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#7a0018]/90 via-[#990022]/60 to-[#990022]/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

        <div className="relative max-w-lg">
          <h2 className="text-4xl xl:text-5xl font-black leading-tight tracking-tight font-['Outfit']">
            Run your restaurant with {companyName}
          </h2>
          <p className="mt-4 text-base xl:text-lg text-white/85 leading-relaxed">
            Manage orders, menu and outlet details from one place.
          </p>
        </div>
      </aside>

      {/* Main Container: mobile app layout, right-hand form column on desktop */}
      <div className="w-full max-w-[430px] min-h-screen bg-gradient-to-b from-[#FFFDF9] via-[#FFF9F4] to-[#FFF3EC] sm:shadow-[0_20px_60px_rgba(0,0,0,0.08)] relative flex flex-col justify-between pb-6 overflow-hidden lg:max-w-none lg:flex-1 lg:justify-center lg:items-center lg:py-10 lg:shadow-none">
        {/* Desktop support link (the mobile one sits on the banner) */}
        <Link
          to="/food/restaurant/support"
          className="hidden lg:flex absolute top-6 right-8 z-30 items-center gap-1.5 text-sm font-bold text-[#D3122A] hover:text-[#B00A25] px-3 py-1.5 rounded-full hover:bg-[#D3122A]/5 transition-colors"
        >
          <Headphones className="w-4 h-4 stroke-[2.4]" />
          <span>Support</span>
        </Link>

        
        {/* --- Top Section: Culinary Photographic Banner & Organic Crimson Wave --- */}
        <div className="relative w-full h-[250px] sm:h-[270px] overflow-hidden lg:hidden">
          {/* Header Image */}
          <img
            src="/restaurant-banner.jpg"
            alt="Culinary Kitchen Banner"
            className="w-full h-full object-cover object-center filter brightness-[0.92] contrast-105"
            onError={(e) => {
              e.currentTarget.onerror = null
              e.currentTarget.src = "/restaurant-banner.jpg"
            }}
          />

          {/* Dark Red & Crimson Gradient Overlays matching reference image */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#7a0018]/90 via-[#990022]/60 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20" />

          {/* Sliced Tomato graphic accent on top-left */}
          <div className="absolute top-3 left-3 w-16 h-16 rounded-full bg-radial from-[#FF3B30] to-[#B00A25] shadow-lg border-2 border-[#FF6B6B]/40 flex items-center justify-center pointer-events-none opacity-90 overflow-hidden">
            <div className="w-12 h-12 rounded-full border border-yellow-200/40 relative flex items-center justify-center">
              <div className="absolute w-2 h-2 rounded-full bg-yellow-100/60" />
              <div className="absolute top-1 left-3 w-1.5 h-1.5 rounded-full bg-yellow-200/80" />
              <div className="absolute bottom-2 right-2 w-1.5 h-1.5 rounded-full bg-yellow-200/80" />
              <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-yellow-200/80" />
            </div>
          </div>

          {/* Organic Floating Green Leaf near Tomato */}
          <div className="absolute top-3 left-20 pointer-events-none">
            <BotanicalLeaf className="w-9 h-9" rotate={-25} opacity={0.95} />
          </div>

          {/* Red Outline Chef Hat Icon over chef hat on right */}
          <div className="absolute top-16 right-9 pointer-events-none drop-shadow-md">
            <ChefHat className="w-10 h-10 text-[#FF4D6D] stroke-[2.2]" />
          </div>

          {/* Top Right "Support" Button with Headphones */}
          <Link
            to="/food/restaurant/support"
            className="absolute top-5 right-5 z-20 flex items-center gap-1.5 text-white/95 hover:text-white font-bold text-sm drop-shadow-md px-3 py-1.5 rounded-full bg-black/20 hover:bg-black/30 backdrop-blur-sm transition-all focus:outline-none"
          >
            <Headphones className="w-4 h-4 stroke-[2.4]" />
            <span>Support</span>
          </Link>

          {/* Curved Organic Separator Wave at bottom */}
          <div className="absolute -bottom-1 left-0 right-0 pointer-events-none">
            <svg
              viewBox="0 0 500 120"
              preserveAspectRatio="none"
              className="w-full h-16 sm:h-20"
            >
              <path
                d="M0,0 C150,110 350,110 500,0 L500,120 L0,120 Z"
                fill="#FFFDF9"
              />
            </svg>
          </div>
        </div>

        {/* --- Center Overlapping Logo Badge & "RESTAURANT PARTNER" Pill --- */}
        <div className="relative z-20 flex flex-col items-center -mt-16 sm:-mt-20 lg:mt-0">
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, type: "spring", stiffness: 200, damping: 20 }}
            className="w-32 h-32 sm:w-36 sm:h-36 lg:w-28 lg:h-28 rounded-full bg-white shadow-[0_12px_32px_rgba(0,0,0,0.12)] border-4 border-white overflow-hidden p-1.5 flex items-center justify-center relative group"
          >
            <img
              src={logoUrl}
              alt="Restaurant Partner Logo"
              className="w-full h-full object-contain filter drop-shadow select-none pointer-events-none group-hover:scale-105 transition-transform duration-300"
              onError={(e) => {
                e.currentTarget.onerror = null
                e.currentTarget.src = "/logo.png"
              }}
            />
          </motion.div>

          {/* "RESTAURANT PARTNER" Title & Red Line */}
          <div className="text-center mt-3">
            <p className="text-[12px] sm:text-[13px] font-black uppercase tracking-[0.26em] text-[#4b5563]">
              RESTAURANT PARTNER
            </p>
            <div className="w-12 h-1 bg-[#D3122A] rounded-full mx-auto mt-1.5" />
          </div>
        </div>

        {/* --- Floating Realistic Green Leaves in Background --- */}
        <div className="absolute top-[320px] -left-2 pointer-events-none z-10 lg:hidden">
          <BotanicalLeaf className="w-11 h-11" rotate={-35} opacity={0.9} />
        </div>
        <div className="absolute top-[340px] -right-2 pointer-events-none z-10 lg:hidden">
          <BotanicalLeaf className="w-10 h-10" rotate={30} opacity={0.85} />
        </div>

        {children}

        {/* --- Trust Badges: BUSINESS VERIFIED & PARTNER SUCCESS --- */}
        <div className="relative z-20 flex items-center justify-center gap-5 sm:gap-6 mt-6 pb-2 text-gray-400 select-none">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="w-5 h-5 rounded-full border border-[#D3122A]/30 text-[#D3122A] flex items-center justify-center">
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-gray-400">
              BUSINESS VERIFIED
            </span>
          </div>

          <div className="h-4 w-px bg-gray-300" />

          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="w-5 h-5 rounded-full border border-[#D3122A]/30 text-[#D3122A] flex items-center justify-center">
              <Heart className="w-3.5 h-3.5" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-gray-400">
              PARTNER SUCCESS
            </span>
          </div>
        </div>

        {/* --- Bottom Ambient Soft Organic Wave Decor --- */}
        <div className="relative w-full h-8 overflow-hidden pointer-events-none opacity-40 lg:hidden">
          <div className="absolute inset-0 bg-gradient-to-t from-[#FFE8DA] to-transparent" />
        </div>
      </div>
    </div>
  )
}
