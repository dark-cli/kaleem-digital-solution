// A field's clear button, inside the field at its end (the owner, 2026-12-22: "just use an X in the input field
// itself"): shown only while the field holds text; out of the Tab order as the app's field X (web visit/Combo.jsx).
// The field's wrapper is `relative`; the field keeps pe-11 for it.
import { X } from 'lucide-react'

export default function ClearButton({ label, onClear }) {
  return (
    <button type="button" tabIndex={-1} aria-label={label} title={label}
      // mousedown kept from taking the focus out of the field, so the keyboard stays up on a phone
      onMouseDown={(e) => e.preventDefault()} onClick={onClear}
      className="absolute inset-y-0 end-0 flex w-11 items-center justify-center rounded-e-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
      <X className="size-4" aria-hidden="true" />
    </button>
  )
}
