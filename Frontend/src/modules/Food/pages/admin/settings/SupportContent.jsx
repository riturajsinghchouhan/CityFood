import { useState, useEffect } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import api from "@food/api";
import { Textarea } from "@food/components/ui/textarea";
import { legalHtmlToPlainText, plainTextToLegalHtml } from "@food/utils/legalContentFormat";

const ROLES = ["user", "restaurant", "delivery"];
const ROLE_LABELS = { user: "User", restaurant: "Restaurant", delivery: "Delivery" };
const MAX_FAQS = 30;

const EMPTY_FORM = {
  title: "", subtitle: "",
  email: "", emailLabel: "",
  phone: "", phoneLabel: "",
  hours: "", hoursLabel: "",
  faqTitle: "", faqs: [],
  noteTitle: "", note: "",
  content: "",
};

const toForm = (data) => ({
  ...EMPTY_FORM,
  ...data,
  faqs: Array.isArray(data?.faqs) ? data.faqs : [],
  content: legalHtmlToPlainText(data?.content || ""),
});

const inputClass =
  "w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 text-sm text-slate-700";

function Field({ label, hint, ...props }) {
  return (
    <label className="block">
      <span className="block text-xs font-bold text-slate-500 mb-1.5">{label}</span>
      <input className={inputClass} {...props} />
      {hint && <span className="block text-xs text-slate-400 mt-1">{hint}</span>}
    </label>
  );
}

function Section({ title, description, action, children }) {
  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          {description && <p className="text-sm text-slate-500 mt-0.5">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function SupportContent() {
  const [activeRole, setActiveRole] = useState("user");
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    api.get(`/food/admin/pages-social-media/support_${activeRole}`, { contextModule: "admin" })
      .then((response) => {
        if (!cancelled) setForm(toForm(response?.data?.data));
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(true);
        toast.error(error?.response?.data?.message || "Failed to load support page");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [activeRole, reloadKey]);

  const setField = (field) => (e) => {
    const { value } = e.target;
    setForm((prev) => ({ ...prev, [field]: value }));
  };
  const bind = (field) => ({ value: form[field], onChange: setField(field) });

  const setFaq = (index, field, value) =>
    setForm((prev) => ({
      ...prev,
      faqs: prev.faqs.map((faq, i) => (i === index ? { ...faq, [field]: value } : faq)),
    }));
  const addFaq = () => setForm((prev) => ({ ...prev, faqs: [...prev.faqs, { question: "", answer: "" }] }));
  const removeFaq = (index) =>
    setForm((prev) => ({ ...prev, faqs: prev.faqs.filter((_, i) => i !== index) }));

  const handleSave = async (e) => {
    e.preventDefault();
    if (form.faqs.some((faq) => !faq.question.trim() !== !faq.answer.trim())) {
      toast.error("Every FAQ needs both a question and an answer");
      return;
    }
    try {
      setSaving(true);
      const response = await api.put(
        `/food/admin/pages-social-media/support_${activeRole}`,
        { ...form, content: form.content.trim() ? plainTextToLegalHtml(form.content) : "" },
        { contextModule: "admin" }
      );
      setForm(toForm(response?.data?.data));
      toast.success(`${ROLE_LABELS[activeRole]} support page updated successfully`);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to save support page");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 lg:p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Support</h1>
            <p className="text-sm text-slate-600 mt-1">
              Manage the Help & Support page for each role. Anything left empty is hidden on that page.
            </p>
          </div>
          <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl shadow-sm">
            {ROLES.map((role) => (
              <button
                key={role}
                type="button"
                disabled={saving}
                onClick={() => setActiveRole(role)}
                className={`px-6 py-2 text-sm font-semibold rounded-lg transition-all duration-200 ${
                  activeRole === role
                    ? "bg-orange-500 text-white shadow-md shadow-orange-500/20"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                {ROLE_LABELS[role]}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="min-h-[400px] flex items-center justify-center">
            <div className="w-10 h-10 border-4 border-orange-500/30 border-t-orange-500 rounded-full animate-spin"></div>
          </div>
        ) : loadError ? (
          <div className="min-h-[300px] flex flex-col items-center justify-center gap-4 bg-white rounded-2xl border border-slate-200">
            <p className="text-sm text-slate-600">Could not load this support page.</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="px-5 py-2 bg-slate-900 text-white rounded-lg text-sm font-semibold"
            >
              Retry
            </button>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            <Section title="Page heading">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Title" maxLength={100} required {...bind("title")} />
                <Field label="Subtitle" maxLength={100} {...bind("subtitle")} />
              </div>
            </Section>

            <Section
              title="Contact details"
              description={activeRole === "user"
                ? "Also used in the website footer, Help Center and Order Help."
                : undefined}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Support email" type="email" maxLength={100} {...bind("email")} />
                <Field label="Email card heading" maxLength={100} {...bind("emailLabel")} />
                <Field label="Support phone" type="tel" maxLength={20} {...bind("phone")} />
                <Field label="Phone card heading" maxLength={100} {...bind("phoneLabel")} />
                <Field label="Support hours" maxLength={200} {...bind("hours")} />
                <Field label="Hours card heading" maxLength={100} {...bind("hoursLabel")} />
              </div>
            </Section>

            <Section
              title="FAQs"
              action={
                <button
                  type="button"
                  onClick={addFaq}
                  disabled={form.faqs.length >= MAX_FAQS}
                  className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-orange-600 border border-orange-200 rounded-lg hover:bg-orange-50 disabled:opacity-50 shrink-0"
                >
                  <Plus className="w-4 h-4" /> Add FAQ
                </button>
              }
            >
              <Field label="Section heading" maxLength={100} {...bind("faqTitle")} />
              <div className="space-y-4 mt-4">
                {form.faqs.length === 0 && (
                  <p className="text-sm text-slate-500">No FAQs. The FAQ section is hidden on the page.</p>
                )}
                {form.faqs.map((faq, index) => (
                  <div key={index} className="flex items-start gap-3 border border-slate-200 rounded-xl p-4">
                    <div className="flex-1 space-y-2">
                      <input
                        className={`${inputClass} font-semibold`}
                        placeholder="Question"
                        aria-label={`Question ${index + 1}`}
                        maxLength={300}
                        value={faq.question}
                        onChange={(e) => setFaq(index, "question", e.target.value)}
                      />
                      <Textarea
                        placeholder="Answer"
                        aria-label={`Answer ${index + 1}`}
                        maxLength={2000}
                        value={faq.answer}
                        onChange={(e) => setFaq(index, "answer", e.target.value)}
                        className="min-h-[70px] text-sm text-slate-700 border-slate-200"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFaq(index)}
                      title="Remove FAQ"
                      aria-label={`Remove FAQ ${index + 1}`}
                      className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </Section>

            <Section title="Security note">
              <div className="grid grid-cols-1 gap-4">
                <Field label="Heading" maxLength={100} {...bind("noteTitle")} />
                <Field label="Text" maxLength={500} {...bind("note")} />
              </div>
            </Section>

            <Section
              title="Additional content"
              description="Optional. Shown below the FAQs. Use # for headings, - for bullets and **text** for bold."
            >
              <Textarea
                aria-label="Additional content"
                value={form.content}
                onChange={setField("content")}
                className="min-h-[180px] text-sm text-slate-700 leading-relaxed border-slate-200"
              />
            </Section>

            <div className="flex justify-end pb-6">
              <button
                type="submit"
                disabled={saving}
                className="px-8 py-3 bg-orange-500 text-white rounded-xl hover:bg-orange-600 font-bold shadow-lg shadow-orange-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
