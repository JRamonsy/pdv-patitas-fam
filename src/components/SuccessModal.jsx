"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, X } from "lucide-react";

export default function SuccessModal({ title, description, onClose }) {
  const dialogRef = useRef(null);
  const buttonRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    buttonRef.current?.focus();
    document.body.style.overflow = "hidden";

    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-[#d8d8dd] bg-[#ffffff] p-5 text-[#1c1c1e] shadow-2xl backdrop:bg-[#1c1c1e]/55 sm:p-6"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"><CheckCircle2 size={25} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-lg font-black">{title}</h2>
          <p id={descriptionId} className="mt-1 text-sm text-[#636366]">{description}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-[#f2f2f7]"><X size={20} /></button>
      </div>
      <button ref={buttonRef} type="button" onClick={onClose} className="mt-5 min-h-11 w-full rounded-xl bg-[#356859] px-4 text-sm font-black text-white hover:bg-[#274e43]">Entendido</button>
    </dialog>,
    document.body,
  );
}
