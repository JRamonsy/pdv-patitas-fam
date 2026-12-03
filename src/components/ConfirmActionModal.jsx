"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export default function ConfirmActionModal({
  title,
  description,
  confirmLabel,
  confirmationText,
  backLabel = "Regresar",
  pendingLabel,
  pending = false,
  error,
  returnFocusRef,
  onClose,
  onConfirm,
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef(null);
  const initialFocusRef = useRef(null);
  const [confirmation, setConfirmation] = useState("");
  const canConfirm = !pending && (!confirmationText || confirmation === confirmationText);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const fallbackFocus = returnFocusRef?.current;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    initialFocusRef.current?.focus();
    document.body.style.overflow = "hidden";

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
      else fallbackFocus?.focus();
    };
  }, [returnFocusRef]);

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-[#ded9cc] bg-[#fffdf8] p-5 text-[#17221d] shadow-2xl backdrop:bg-[#17221d]/55 sm:p-6"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-lg font-black">{title}</h2>
        <button type="button" onClick={onClose} disabled={pending} aria-label="Cerrar" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-[#f4f1e8] disabled:opacity-50">
          <X size={20} />
        </button>
      </div>
      <p id={descriptionId} className="mt-1 text-sm text-[#66736b]">{description}</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (canConfirm) onConfirm();
      }}>
        {confirmationText && (
          <label className="mt-4 block text-sm font-bold">
            Escribe {confirmationText} para confirmar
            <input ref={initialFocusRef} type="text" autoComplete="off" spellCheck={false} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} readOnly={pending} className="mt-2 h-11 w-full rounded-xl border border-[#ded9cc] bg-white px-3 font-semibold focus:border-red-400 focus:outline-none focus:ring-4 focus:ring-red-100" />
          </label>
        )}
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p>}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button ref={confirmationText ? undefined : initialFocusRef} type="button" onClick={onClose} disabled={pending} className="min-h-11 rounded-xl px-4 text-sm font-bold text-[#66736b] hover:bg-[#f4f1e8] disabled:opacity-50">{backLabel}</button>
          <button type="submit" disabled={!canConfirm} className="min-h-11 rounded-xl bg-red-700 px-4 text-sm font-black text-white hover:bg-red-800 disabled:opacity-50">{pending ? pendingLabel : confirmLabel}</button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
