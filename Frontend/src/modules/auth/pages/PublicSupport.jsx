import React, { useState, useEffect } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  Mail,
  Phone,
  MessageSquare,
  Clock,
  ShieldCheck
} from "lucide-react"
import AnimatedPage from "@food/components/user/AnimatedPage"
import { adminAPI, publicAPI } from "@food/api"

const ROLE_COPY = {
  user: {
    subtitle: "Customer Information",
    support: "Customer Support",
    helpline: "Customer Helpline",
    faqTitle: "Customer FAQs",
    faqs: [
      {
        question: "How do I place an order?",
        answer: "Browse restaurants, add items to your cart, and proceed to checkout. Select your delivery address and payment method, then confirm your order."
      },
      {
        question: "Can I modify or cancel my order?",
        answer: "You can modify or cancel your order within 5 minutes of placing it. After that, please contact support for assistance."
      }
    ]
  },
  restaurant: {
    subtitle: "Restaurant Partner Information",
    support: "Merchant Support",
    helpline: "Merchant Helpline",
    faqTitle: "Merchant FAQs",
    faqs: [
      {
        question: "How to update menu prices?",
        answer: "You can update prices instantly through the 'Menu Management' section in your portal."
      },
      {
        question: "Delay in payout settlement?",
        answer: "Payouts are settled within 48 hours of order completion. Contact support for delays exceeding 3 days."
      },
      {
        question: "Technical issue with tablet?",
        answer: "Restart the app and check internet connectivity. If issue persists, call our technical helpline."
      }
    ]
  }
}

// role: whose admin-managed support content to show ("user" | "restaurant")
export default function PublicSupport({ role = "user" }) {
  const navigate = useNavigate()
  const copy = ROLE_COPY[role] || ROLE_COPY.user
  // Contact details come only from admin Business Settings; empty ones are not shown.
  const [settings, setSettings] = useState({ supportEmail: "", supportPhone: "", supportHours: "", companyName: "" })

  useEffect(() => {
    adminAPI.getPublicBusinessSettings()
      .then(res => {
        const data = res?.data?.data || res?.data
        if (data) {
          setSettings({
            supportEmail: data.supportEmail || "",
            supportPhone: data.supportPhone || "",
            supportHours: data.supportHours || "",
            companyName: data.companyName || ""
          })
        }
      })
      .catch(() => null)
  }, [])

  const [page, setPage] = useState(null)

  useEffect(() => {
    let cancelled = false
    publicAPI.getSupport(role)
      .then(res => {
        if (!cancelled) setPage(res?.data?.data || null)
      })
      .catch(() => null)
    return () => { cancelled = true }
  }, [role])

  return (
    <AnimatedPage className="min-h-screen bg-[#F8F9FA] font-['Inter',sans-serif]">
      {/* Header */}
      <div className="bg-white sticky top-0 z-10 px-4 py-4 flex items-center gap-3 border-b border-gray-100">
        <button onClick={() => navigate(-1)} className="p-1 hover:bg-gray-50 rounded-full transition-colors">
          <ArrowLeft className="h-5 w-5 text-gray-800" />
        </button>
        <div>
          <h1 className="text-[17px] font-bold text-gray-900 leading-tight">Help & Support</h1>
          <p className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mt-0.5">{copy.subtitle}</p>
        </div>
      </div>

      <div className="max-w-md mx-auto px-4 py-6">
        
        {/* Contact Cards */}
        <div className="space-y-4 mb-8">
          
          {/* Email Support Card */}
          {settings.supportEmail && (
          <div className="bg-white rounded-2xl p-6 flex flex-col items-center text-center shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-50">
            <div className="w-12 h-12 border-2 border-[#DC2626] rounded-xl flex items-center justify-center mb-4 bg-red-50/50">
              <Mail className="h-5 w-5 text-[#DC2626]" />
            </div>
            <h3 className="text-[11px] font-bold text-gray-900 uppercase tracking-widest mb-2">{copy.support}</h3>
            <a href={`mailto:${settings.supportEmail}`} className="text-[13px] font-medium text-gray-600 hover:text-[#DC2626] transition-colors mb-3">
              {settings.supportEmail}
            </a>
            <a href={`mailto:${settings.supportEmail}`} className="text-[10px] font-bold text-[#DC2626] uppercase tracking-widest">
              Email Support
            </a>
          </div>
          )}

          {/* Phone Support Card */}
          {settings.supportPhone && (
          <div className="bg-white rounded-2xl p-6 flex flex-col items-center text-center shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-50">
            <div className="w-12 h-12 border-2 border-[#DC2626] rounded-xl flex items-center justify-center mb-4 bg-red-50/50">
              <Phone className="h-5 w-5 text-[#DC2626]" />
            </div>
            <h3 className="text-[11px] font-bold text-gray-900 uppercase tracking-widest mb-2">{copy.helpline}</h3>
            <a href={`tel:${settings.supportPhone?.replace(/[^0-9+]/g, '')}`} className="text-[13px] font-medium text-gray-600 hover:text-[#DC2626] transition-colors mb-3">
              {settings.supportPhone}
            </a>
            <a href={`tel:${settings.supportPhone.replace(/[^0-9+]/g, '')}`} className="text-[10px] font-bold text-[#DC2626] uppercase tracking-widest">
              Instant Call
            </a>
          </div>
          )}

        </div>



        {/* Admin-managed content replaces the default FAQs */}
        {page?.content ? (
        <div className="mb-8">
          <h2 className="text-[17px] font-bold text-gray-900 mb-4">{page.title || "Help & Support"}</h2>
          <div
            className="prose prose-sm max-w-none text-gray-600 break-words"
            dangerouslySetInnerHTML={{ __html: page.content }}
          />
        </div>
        ) : (
        <div className="mb-8">
          <h2 className="text-[17px] font-bold text-gray-900 mb-6">{copy.faqTitle}</h2>
          <div className="space-y-6">
            {copy.faqs.map((faq, index) => (
              <div key={index} className="flex gap-3">
                <div className="flex-shrink-0 mt-0.5">
                  <MessageSquare className="h-[18px] w-[18px] text-[#DC2626]" />
                </div>
                <div>
                  <h4 className="text-[13px] font-bold text-gray-900 mb-1">{faq.question}</h4>
                  <p className="text-[12px] text-gray-500 leading-relaxed">{faq.answer}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        )}

        {/* Info Cards */}
        <div className="space-y-3 mb-12">
          
          {settings.supportHours && (
          <div className="bg-white rounded-xl p-4 flex gap-4 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-50">
            <div className="flex-shrink-0 mt-0.5">
              <Clock className="h-[18px] w-[18px] text-[#DC2626]" />
            </div>
            <div>
              <h4 className="text-[10px] font-bold text-gray-900 uppercase tracking-widest mb-1">Business Hours</h4>
              <p className="text-[11px] text-gray-500 leading-relaxed">{settings.supportHours}</p>
            </div>
          </div>
          )}

          <div className="bg-white rounded-xl p-4 flex gap-4 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-50">
            <div className="flex-shrink-0 mt-0.5">
              <ShieldCheck className="h-[18px] w-[18px] text-[#DC2626]" />
            </div>
            <div>
              <h4 className="text-[10px] font-bold text-gray-900 uppercase tracking-widest mb-1">Secure Support</h4>
              <p className="text-[11px] text-gray-500 leading-relaxed">Our support staff will never ask for your password or financial credentials.</p>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="text-center pb-8">
          <p className="text-[9px] font-bold text-gray-400 tracking-widest uppercase">&copy; {new Date().getFullYear()} {settings.companyName || "CityFood"}. All Rights Reserved.</p>
        </div>

      </div>
    </AnimatedPage>
  )
}
