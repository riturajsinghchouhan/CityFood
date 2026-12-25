import React, { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { LifeBuoy, Mail, Phone, MapPin, Clock, ShieldAlert } from "lucide-react"
import { adminAPI } from "@food/api"
import SiteLayout, { COMPANY_LEGAL_NAME } from "./SiteLayout"

const FAQS = [
  {
    question: "How do I place an order?",
    answer: "Download the CityFood app, choose a restaurant near you, add items to your cart and check out with your preferred payment method.",
  },
  {
    question: "My order is late or items are missing. What should I do?",
    answer: "Open the order in the CityFood app and use the help option, or contact our support team using the details on this page with your order ID.",
  },
  {
    question: "How do refunds work?",
    answer: "Eligible refunds are processed back to the original payment method. See our Refund Policy for timelines and conditions.",
  },
  {
    question: "I want to partner with CityFood. Who do I contact?",
    answer: "Restaurants, delivery partners and franchise applicants can apply through the partner pages linked on our home page.",
  },
]

export default function SiteSupportPage() {
  const [settings, setSettings] = useState({ supportEmail: "", supportPhone: "", supportHours: "", address: "" })

  useEffect(() => {
    let isMounted = true
    adminAPI.getPublicBusinessSettings()
      .then((res) => {
        const data = res?.data?.data || res?.data
        if (isMounted && data) {
          setSettings({
            supportEmail: data.supportEmail || "",
            supportPhone: data.supportPhone || "",
            supportHours: data.supportHours || "",
            address: data.address || "",
          })
        }
      })
      .catch(() => null)
    return () => {
      isMounted = false
    }
  }, [])

  const contacts = [
    settings.supportEmail && { icon: Mail, label: "Email us", value: settings.supportEmail, href: `mailto:${settings.supportEmail}` },
    settings.supportPhone && { icon: Phone, label: "Call us", value: settings.supportPhone, href: `tel:${settings.supportPhone.replace(/\s+/g, "")}` },
    settings.supportHours && { icon: Clock, label: "Support hours", value: settings.supportHours },
    settings.address && { icon: MapPin, label: "Registered office", value: settings.address },
  ].filter(Boolean)

  return (
    <SiteLayout title="Help & Support" subtitle="We're here to help you with your orders and account" icon={LifeBuoy}>
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
            <h2 className="text-lg font-black text-gray-900 mb-4">Contact us</h2>
            {contacts.length > 0 ? (
              <ul className="space-y-4">
                {contacts.map(({ icon: Icon, label, value, href }) => (
                  <li key={label} className="flex items-start gap-3">
                    <div className="w-10 h-10 shrink-0 rounded-xl bg-rose-50 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-[#e23744]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-400">{label}</p>
                      {href ? (
                        <a href={href} className="text-sm font-semibold text-gray-800 hover:text-[#e23744] break-words">{value}</a>
                      ) : (
                        <p className="text-sm font-semibold text-gray-800 break-words">{value}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-500">Contact details will be available shortly.</p>
            )}
            <p className="mt-6 pt-4 border-t border-gray-100 text-xs text-gray-500">
              CityFood is operated by <strong className="text-gray-800">{COMPANY_LEGAL_NAME}</strong>.
            </p>
          </div>

          <div id="report-fraud" className="bg-white rounded-3xl p-6 shadow-sm border border-amber-100">
            <div className="flex items-center gap-2 mb-2">
              <ShieldAlert className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg font-black text-gray-900">Report a fraud</h2>
            </div>
            <p className="text-sm text-gray-600 leading-relaxed">
              CityFood will never ask for your OTP, PIN, card details or passwords over call, SMS or email. If someone contacts you
              claiming to be from CityFood and asks for such details, do not share them and report it to us immediately
              {settings.supportEmail ? <> at <a href={`mailto:${settings.supportEmail}`} className="font-semibold text-[#e23744]">{settings.supportEmail}</a></> : null}.
            </p>
          </div>
        </div>

        <div className="lg:col-span-3 bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100">
          <h2 className="text-lg font-black text-gray-900 mb-4">Frequently asked questions</h2>
          <div className="divide-y divide-gray-100">
            {FAQS.map((faq) => (
              <details key={faq.question} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm sm:text-base font-bold text-gray-800">
                  {faq.question}
                  <span className="text-[#e23744] transition-transform group-open:rotate-45 text-xl leading-none">+</span>
                </summary>
                <p className="mt-2 text-sm text-gray-600 leading-relaxed">{faq.answer}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 text-sm text-gray-500">
            Read our <Link to="/refund-policy" className="font-semibold text-[#e23744] hover:underline">Refund Policy</Link>,{" "}
            <Link to="/cancellation-policy" className="font-semibold text-[#e23744] hover:underline">Cancellation Policy</Link> and{" "}
            <Link to="/terms-of-service" className="font-semibold text-[#e23744] hover:underline">Terms of Service</Link> for more details.
          </p>
        </div>
      </div>
    </SiteLayout>
  )
}
