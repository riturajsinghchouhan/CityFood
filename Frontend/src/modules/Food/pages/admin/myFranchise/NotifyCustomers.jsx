import { useEffect, useState } from "react"
import { BellRing, Loader2, Send } from "lucide-react"
import { toast } from "sonner"
import { franchiseAPI } from "@food/api"
import { apiErrorMessage } from "@food/pages/admin/franchise/franchiseUi"
import { PageHeader } from "./shared"

const toDateLabel = (value) => {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return "N/A"
  return date.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true })
}

/** Franchise owner: send a push notification to every customer who has ordered under this franchise. */
export default function NotifyCustomers() {
  const [form, setForm] = useState({ title: "", message: "", link: "" })
  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const loadHistory = async () => {
    try {
      setHistoryLoading(true)
      const res = await franchiseAPI.getMessages({ page: 1, limit: 50 })
      setHistory(res?.data?.data?.items || [])
    } catch {
      setHistory([])
    } finally {
      setHistoryLoading(false)
    }
  }

  useEffect(() => { loadHistory() }, [])

  const submit = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.message.trim()) return
    try {
      setSubmitting(true)
      const res = await franchiseAPI.sendMessage({
        title: form.title.trim(),
        message: form.message.trim(),
        link: form.link.trim(),
      })
      const count = res?.data?.data?.targetCount || 0
      toast.success(`Sent to ${count} customer${count === 1 ? "" : "s"}`)
      setForm({ title: "", message: "", link: "" })
      await loadHistory()
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not send the message"))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="p-2 lg:p-3 bg-slate-50 min-h-screen">
      <div className="w-full mx-auto max-w-5xl flex flex-col gap-4">
        <PageHeader icon={BellRing} title="Notify Customers" subtitle="Send a push notification to every customer who has ordered from your franchise." />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <form onSubmit={submit} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-4 flex flex-col gap-3">
            <h2 className="text-sm font-bold text-slate-900">Send message</h2>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Title</span>
              <input
                value={form.title}
                onChange={(e) => setForm((v) => ({ ...v, title: e.target.value }))}
                placeholder="e.g. Weekend offer!"
                maxLength={150}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Message</span>
              <textarea
                value={form.message}
                onChange={(e) => setForm((v) => ({ ...v, message: e.target.value }))}
                placeholder="What do you want to tell your customers?"
                rows={5}
                maxLength={1000}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 resize-y"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Link (optional)</span>
              <input
                value={form.link}
                onChange={(e) => setForm((v) => ({ ...v, link: e.target.value }))}
                placeholder="Opens when the notification is tapped"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="self-end inline-flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Send to all customers
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-4">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Sent messages</h2>
            {historyLoading ? (
              <div className="py-10 text-xs text-slate-500 flex flex-col items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
                Loading...
              </div>
            ) : history.length === 0 ? (
              <div className="py-10 text-xs text-slate-500 text-center">No messages sent yet.</div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 text-[10px] font-bold text-slate-700 uppercase tracking-wider">Title</th>
                      <th className="px-3 py-2 text-[10px] font-bold text-slate-700 uppercase tracking-wider">Message</th>
                      <th className="px-3 py-2 text-[10px] font-bold text-slate-700 uppercase tracking-wider">Recipients</th>
                      <th className="px-3 py-2 text-[10px] font-bold text-slate-700 uppercase tracking-wider">Date</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-slate-100">
                    {history.map((item) => (
                      <tr key={item?._id} className="align-top">
                        <td className="px-3 py-2"><span className="text-[11px] font-semibold text-slate-900">{item?.title}</span></td>
                        <td className="px-3 py-2"><span className="text-[11px] text-slate-600 line-clamp-2 max-w-[220px]">{item?.message}</span></td>
                        <td className="px-3 py-2"><span className="text-[11px] font-medium text-slate-700">{item?.targetCount || 0}</span></td>
                        <td className="px-3 py-2 whitespace-nowrap"><span className="text-[11px] text-slate-500">{toDateLabel(item?.createdAt)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
