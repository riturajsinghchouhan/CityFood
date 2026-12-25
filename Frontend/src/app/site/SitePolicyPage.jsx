import React, { useEffect, useState } from "react"
import { FileText, Lock, Receipt, Truck, XCircle, Loader2 } from "lucide-react"
import api from "@food/api"
import { API_ENDPOINTS } from "@food/api/config"
import SiteLayout from "./SiteLayout"

// Same admin-managed content the user app shows under /profile/*, rendered on the public website
const POLICIES = {
  terms: { endpoint: API_ENDPOINTS.ADMIN.TERMS_PUBLIC, title: "Terms of Service", icon: FileText },
  privacy: { endpoint: API_ENDPOINTS.ADMIN.PRIVACY_PUBLIC, title: "Privacy Policy", icon: Lock },
  refund: { endpoint: API_ENDPOINTS.ADMIN.REFUND_PUBLIC, title: "Refund Policy", icon: Receipt },
  cancellation: { endpoint: API_ENDPOINTS.ADMIN.CANCELLATION_PUBLIC, title: "Cancellation Policy", icon: XCircle },
  shipping: { endpoint: API_ENDPOINTS.ADMIN.SHIPPING_PUBLIC, title: "Shipping Policy", icon: Truck },
}

export default function SitePolicyPage({ type }) {
  const policy = POLICIES[type] || POLICIES.terms
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState({ title: policy.title, content: "" })

  useEffect(() => {
    let isMounted = true
    setLoading(true)
    api.get(policy.endpoint)
      .then((response) => {
        if (isMounted && response?.data?.success) {
          setData(response.data.data || { title: policy.title, content: "" })
        }
      })
      .catch((error) => {
        console.error(`Error fetching ${type} policy:`, error)
      })
      .finally(() => {
        if (isMounted) setLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [policy.endpoint, policy.title, type])

  return (
    <SiteLayout title={data.title || policy.title} subtitle="CityFood Policy" icon={policy.icon}>
      <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-sm border border-gray-100">
        {loading ? (
          <div className="flex flex-col items-center gap-4 py-20">
            <Loader2 className="h-10 w-10 animate-spin text-[#e23744]" />
            <p className="text-gray-500 font-bold uppercase tracking-widest text-xs">Loading...</p>
          </div>
        ) : data.content ? (
          // Tailwind typography plugin isn't installed, so admin-authored HTML is styled explicitly here
          <div
            className="max-w-none text-sm sm:text-base text-gray-600 leading-relaxed break-words
              [&_h1]:text-2xl [&_h1]:font-black [&_h1]:text-gray-900 [&_h1]:mt-6 [&_h1]:mb-3
              [&_h2]:text-xl [&_h2]:font-black [&_h2]:text-gray-900 [&_h2]:mt-6 [&_h2]:mb-3
              [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-gray-900 [&_h3]:mt-5 [&_h3]:mb-2
              [&_h4]:font-bold [&_h4]:text-gray-900 [&_h4]:mt-4 [&_h4]:mb-2
              [&_p]:mb-4 [&_strong]:text-gray-900 [&_strong]:font-bold
              [&_a]:text-[#e23744] [&_a]:underline
              [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4 [&_li]:mb-1.5
              [&_table]:w-full [&_table]:mb-4 [&_td]:border [&_td]:border-gray-200 [&_td]:p-2 [&_th]:border [&_th]:border-gray-200 [&_th]:p-2
              [&>*:first-child]:mt-0"
            dangerouslySetInnerHTML={{ __html: data.content }}
          />
        ) : (
          <div className="text-center py-20">
            <policy.icon className="w-16 h-16 text-gray-200 mx-auto mb-4" />
            <p className="text-gray-400 font-medium">No content available at the moment.</p>
          </div>
        )}
      </div>
    </SiteLayout>
  )
}
