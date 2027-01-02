import { X } from "lucide-react"
import { getMediaUrl } from "@/shared/utils/media.js"

const INPUT_CLASS = "w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
const FILE_CLASS =
  "block w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"

const toUrl = (file) => {
  const raw = typeof file === "string" ? file : file?.url
  return raw ? getMediaUrl(raw) : ""
}

function Section({ title, children }) {
  return (
    <div className="pt-6 border-t border-slate-200">
      <h4 className="text-sm font-semibold text-slate-900 mb-3">{title}</h4>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>
    </div>
  )
}

function Field({ label, wide = false, ...inputProps }) {
  return (
    <label className={`block ${wide ? "md:col-span-2" : ""}`}>
      <span className="block text-xs text-slate-500 mb-1">{label}</span>
      <input type="text" className={INPUT_CLASS} {...inputProps} />
    </label>
  )
}

function FileField({ label, current, file, accept = "image/*", onChange }) {
  const url = toUrl(current)
  return (
    <div>
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <input
        type="file"
        aria-label={label}
        accept={accept}
        onChange={(e) => onChange(e.target.files?.[0] || null)}
        className={FILE_CLASS}
      />
      <p className="text-xs text-slate-500 mt-1">
        {file ? `New file: ${file.name}` : url ? (
          <a href={url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">View current file</a>
        ) : "Not uploaded"}
      </p>
    </div>
  )
}

function GalleryField({ label, images, files, onImagesChange, onFilesChange }) {
  return (
    <div className="md:col-span-2">
      <p className="text-xs text-slate-500 mb-2">{label}</p>
      {images.length > 0 && (
        <div className="flex flex-wrap gap-3 mb-2">
          {images.map((image, index) => (
            <div key={`${toUrl(image)}-${index}`} className="relative w-20 h-20">
              <img src={toUrl(image)} alt={`${label} ${index + 1}`} className="w-full h-full object-cover rounded-lg border border-slate-200" />
              <button
                type="button"
                aria-label={`Remove ${label} ${index + 1}`}
                onClick={() => onImagesChange(images.filter((_, i) => i !== index))}
                className="absolute -top-2 -right-2 p-1 rounded-full bg-red-600 text-white"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
      <input
        type="file"
        multiple
        accept="image/*"
        aria-label={`Add ${label}`}
        onChange={(e) => onFilesChange(Array.from(e.target.files || []))}
        className={FILE_CLASS}
      />
      {files.length > 0 && <p className="text-xs text-slate-500 mt-1">{files.length} new image(s) will be added</p>}
    </div>
  )
}

/** Zone, address, menu, document and bank fields of the admin restaurant edit form. */
export default function RestaurantEditSections({
  form, setForm, location, setLocation, zoneId, setZoneId, zones, zonesLoading,
  files, setFiles, current, searchInputRef, locationError,
}) {
  const field = (key) => ({
    value: form[key],
    onChange: (e) => setForm((prev) => ({ ...prev, [key]: e.target.value })),
  })
  const locationField = (key) => ({
    value: location[key],
    onChange: (e) => setLocation((prev) => ({ ...prev, [key]: e.target.value })),
  })
  const fileField = (key) => ({
    current: current?.[key],
    file: files[key],
    onChange: (file) => setFiles((prev) => ({ ...prev, [key]: file })),
  })
  const galleryField = (key) => ({
    images: form[key],
    files: files[key] || [],
    onImagesChange: (images) => setForm((prev) => ({ ...prev, [key]: images })),
    onFilesChange: (added) => setFiles((prev) => ({ ...prev, [key]: added })),
  })

  return (
    <>
      <Section title="Zone & Location">
        <label className="block md:col-span-2">
          <span className="block text-xs text-slate-500 mb-1">Service Zone</span>
          <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} disabled={zonesLoading} className={INPUT_CLASS}>
            <option value="" disabled>{zonesLoading ? "Loading zones..." : "Not assigned - select a zone"}</option>
            {zones.map((zone) => (
              <option key={zone._id} value={zone._id}>
                {zone.name || zone.zoneName}{zone.isActive === false ? " (inactive)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="block md:col-span-2">
          <span className="block text-xs text-slate-500 mb-1">Search location</span>
          <input ref={searchInputRef} type="text" className={INPUT_CLASS} placeholder="Start typing and choose from the dropdown..." />
          <span className="block text-[11px] text-slate-500 mt-1">Choosing a suggestion fills the address and coordinates below.</span>
          {locationError && <span className="block text-xs text-red-600 mt-1">{locationError}</span>}
        </label>
        <Field label="Full Address" wide {...locationField("formattedAddress")} />
        <Field label="Address Line 1" {...locationField("addressLine1")} />
        <Field label="Address Line 2" {...locationField("addressLine2")} />
        <Field label="Area" {...locationField("area")} />
        <Field label="City" {...locationField("city")} />
        <Field label="State" {...locationField("state")} />
        <Field label="Pincode" {...locationField("pincode")} />
        <Field label="Landmark" wide {...locationField("landmark")} />
        <Field label="Latitude" inputMode="decimal" {...locationField("latitude")} />
        <Field label="Longitude" inputMode="decimal" {...locationField("longitude")} />
      </Section>

      <Section title="Menu & Offers">
        <Field label="Cuisines (comma separated)" wide {...field("cuisines")} />
        <Field label="Offer" wide {...field("offer")} />
        <Field label="Featured Dish" {...field("featuredDish")} />
        <Field label="Featured Price" type="number" min="0" {...field("featuredPrice")} />
        <GalleryField label="Cover Images" {...galleryField("coverImages")} />
        <GalleryField label="Menu Images" {...galleryField("menuImages")} />
        <FileField label="Menu PDF" accept=".pdf,application/pdf" {...fileField("menuPdf")} />
      </Section>

      <Section title="PAN">
        <Field label="PAN Number" {...field("panNumber")} />
        <Field label="Name on PAN" {...field("nameOnPan")} />
        <FileField label="PAN Document" {...fileField("panImage")} />
      </Section>

      <Section title="GST">
        <label className="md:col-span-2 flex items-center gap-3 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.gstRegistered}
            onChange={(e) => setForm((prev) => ({ ...prev, gstRegistered: e.target.checked }))}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
          GST registered
        </label>
        <Field label="GST Number" {...field("gstNumber")} />
        <Field label="GST Legal Name" {...field("gstLegalName")} />
        <Field label="GST Address" wide {...field("gstAddress")} />
        <FileField label="GST Document" {...fileField("gstImage")} />
      </Section>

      <Section title="FSSAI">
        <Field label="FSSAI Number" {...field("fssaiNumber")} />
        <Field label="FSSAI Expiry" type="date" {...field("fssaiExpiry")} />
        <FileField label="FSSAI Document" {...fileField("fssaiImage")} />
      </Section>

      <Section title="Bank & UPI">
        <Field label="Account Holder Name" {...field("accountHolderName")} />
        <Field label="Account Number" {...field("accountNumber")} />
        <Field label="IFSC Code" {...field("ifscCode")} />
        <label className="block">
          <span className="block text-xs text-slate-500 mb-1">Account Type</span>
          <select {...field("accountType")} className={INPUT_CLASS}>
            <option value="">Select account type</option>
            {[...new Set(["Saving", "Current", form.accountType])].filter(Boolean).map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
        </label>
        <Field label="UPI ID" {...field("upiId")} />
        <FileField label="UPI QR" {...fileField("upiQrImage")} />
      </Section>
    </>
  )
}
