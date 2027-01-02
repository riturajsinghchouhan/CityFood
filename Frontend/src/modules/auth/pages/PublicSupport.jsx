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
import { publicAPI } from "@food/api"
import { useCompanyName } from "@food/hooks/useCompanyName"

// Everything here is managed in admin > Pages & Social Media > Support; empty fields are hidden.
// role: whose page to show ("user" | "restaurant")
export default function PublicSupport({ role = "user" }) {
  const navigate = useNavigate()
  const companyName = useCompanyName()
  const [page, setPage] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    setPage(null)
    setFailed(false)
    publicAPI.getSupport(role)
      .then((res) => {
        if (!cancelled) setPage(res?.data?.data || {})
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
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
          <h1 className="text-[17px] font-bold text-gray-900 leading-tight">{page?.title || "Help & Support"}</h1>
          <p className="text-[10px] font-bold text-gray-400 tracking-wider uppercase mt-0.5">{page?.subtitle}</p>
        </div>
      </div>

      <div className="max-w-md mx-auto px-4 py-6">
        {!page && (
          <p className="text-center text-[13px] text-gray-500 py-10">
            {failed ? "Could not load support details. Please try again later." : "Loading..."}
          </p>
        )}
        
        {/* Contact Cards */}
        <div className="space-y-4 mb-8">
          
          {/* Email Support Card */}
          {page?.email && (
          <div className="bg-white rounded-2xl p-6 flex flex-col items-center text-center shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-50">
            <div className="w-12 h-12 border-2 border-[#DC2626] rounded-xl flex items-center justify-center mb-4 bg-red-50/50">
              <Mail className="h-5 w-5 text-[#DC2626]" />
            </div>
            <h3 className="text-[11px] font-bold text-gray-900 uppercase tracking-widest mb-2">{page.emailLabel}</h3>
            <a href={`mailto:${page.email}`} className="text-[13px] font-medium text-gray-600 hover:text-[#DC2626] transition-colors mb-3">
              {page.email}
            </a>
            <a href={`mailto:${page.email}`} className="text-[10px] font-bold text-[#DC2626] uppercase tracking-widest">
              Email Support
            </a>
          </div>
          )}

          {/* Phone Support Card */}
          {page?.phone && (
          <div className="bg-white rounded-2xl p-6 flex flex-col items-center text-center shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-50">
            <div className="w-12 h-12 border-2 border-[#DC2626] rounded-xl flex items-center justify-center mb-4 bg-red-50/50">
              <Phone className="h-5 w-5 text-[#DC2626]" />
            </div>
            <h3 className="text-[11px] font-bold text-gray-900 uppercase tracking-widest mb-2">{page.phoneLabel}</h3>
            <a href={`tel:${page.phone.replace(/[^0-9+]/g, '')}`} className="text-[13px] font-medium text-gray-600 hover:text-[#DC2626] transition-colors mb-3">
              {page.phone}
            </a>
            <a href={`tel:${page.phone.replace(/[^0-9+]/g, '')}`} className="text-[10px] font-bold text-[#DC2626] uppercase tracking-widest">
              Instant Call
            </a>
          </div>
          )}

        </div>



        {/* FAQs */}
        {page?.faqs?.length > 0 && (
        <div className="mb-8">
          <h2 className="text-[17px] font-bold text-gray-900 mb-6">{page.faqTitle}</h2>
          <div className="space-y-6">
            {page.faqs.map((faq, index) => (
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

        {page?.content && (
          <div
            className="prose prose-sm max-w-none text-gray-600 break-words mb-8"
            dangerouslySetInnerHTML={{ __html: page.content }}
          />
        )}

        {/* Info Cards */}
        <div className="space-y-3 mb-12">
          
          {page?.hours && (
          <div className="bg-white rounded-xl p-4 flex gap-4 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-50">
            <div className="flex-shrink-0 mt-0.5">
              <Clock className="h-[18px] w-[18px] text-[#DC2626]" />
            </div>
            <div>
              <h4 className="text-[10px] font-bold text-gray-900 uppercase tracking-widest mb-1">{page.hoursLabel}</h4>
              <p className="text-[11px] text-gray-500 leading-relaxed">{page.hours}</p>
            </div>
          </div>
          )}

          {page?.note && (
          <div className="bg-white rounded-xl p-4 flex gap-4 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] border border-gray-50">
            <div className="flex-shrink-0 mt-0.5">
              <ShieldCheck className="h-[18px] w-[18px] text-[#DC2626]" />
            </div>
            <div>
              <h4 className="text-[10px] font-bold text-gray-900 uppercase tracking-widest mb-1">{page.noteTitle}</h4>
              <p className="text-[11px] text-gray-500 leading-relaxed">{page.note}</p>
            </div>
          </div>
          )}

        </div>

        {/* Footer */}
        <div className="text-center pb-8">
          <p className="text-[9px] font-bold text-gray-400 tracking-widest uppercase">&copy; {new Date().getFullYear()} {companyName}. All Rights Reserved.</p>
        </div>

      </div>
    </AnimatedPage>
  )
}
