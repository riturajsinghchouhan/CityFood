import React from "react"
import { Link } from "react-router-dom"
import { ShieldCheck, Lock, CreditCard, KeyRound, UserCheck, ShieldAlert } from "lucide-react"
import SiteLayout from "./SiteLayout"

const SECTIONS = [
  {
    icon: Lock,
    title: "Secure connections",
    body: "All communication between the CityFood website, apps and our servers is encrypted in transit using HTTPS.",
  },
  {
    icon: CreditCard,
    title: "Safe payments",
    body: "Online payments are processed by our authorised payment partners. CityFood does not store your full card details on its servers.",
  },
  {
    icon: KeyRound,
    title: "OTP based login",
    body: "Your account is protected with one-time passwords sent to your registered mobile number. Never share your OTP with anyone.",
  },
  {
    icon: UserCheck,
    title: "Verified partners",
    body: "Restaurants, delivery partners and franchise owners go through a verification process before they can operate on CityFood.",
  },
]

export default function SiteSecurityPage() {
  return (
    <SiteLayout title="Security" subtitle="How we keep your account and payments safe" icon={ShieldCheck}>
      <div className="grid gap-5 sm:grid-cols-2">
        {SECTIONS.map(({ icon: Icon, title, body }) => (
          <div key={title} className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
            <div className="w-11 h-11 rounded-xl bg-rose-50 flex items-center justify-center mb-4">
              <Icon className="w-5 h-5 text-[#e23744]" />
            </div>
            <h2 className="text-base sm:text-lg font-black text-gray-900 mb-1.5">{title}</h2>
            <p className="text-sm text-gray-600 leading-relaxed">{body}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-amber-100">
        <div className="flex items-center gap-2 mb-3">
          <ShieldAlert className="w-5 h-5 text-amber-600" />
          <h2 className="text-lg font-black text-gray-900">Stay safe from fraud</h2>
        </div>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-600 leading-relaxed">
          <li>CityFood will never ask for your OTP, UPI PIN, card CVV or passwords.</li>
          <li>Only download the CityFood app from the official Google Play Store or Apple App Store.</li>
          <li>Be careful of fake customer care numbers found on search engines or social media.</li>
          <li>Do not click on payment links received from unknown numbers claiming to be CityFood.</li>
        </ul>
        <p className="mt-4 text-sm text-gray-600">
          Noticed something suspicious?{" "}
          <Link to="/help-support#report-fraud" className="font-semibold text-[#e23744] hover:underline">Report it to us</Link>.
          Learn how we handle your data in our{" "}
          <Link to="/privacy-policy" className="font-semibold text-[#e23744] hover:underline">Privacy Policy</Link>.
        </p>
      </div>
    </SiteLayout>
  )
}
