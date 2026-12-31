import { cloneElement, useId } from "react";

type ControlProps = { id?: string; required?: boolean; "aria-describedby"?: string };

/** Connects label, hint and control, so clicking the label focuses it and screen readers announce it. */
export function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactElement<ControlProps> }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-[var(--t-text)] mb-1.5">{label}{required && <span aria-hidden className="text-[var(--t-accent-text)]"> *</span>}</label>
      {cloneElement(children, { id, required, "aria-describedby": hint ? `${id}-hint` : undefined })}
      {hint && <p id={`${id}-hint`} className="text-xs text-[var(--t-text-muted)] mt-1.5">{hint}</p>}
    </div>
  );
}
