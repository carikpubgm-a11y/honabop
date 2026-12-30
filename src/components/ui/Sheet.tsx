"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { t } from "@/lib/i18n";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** "full": the whole screen. "side": a panel, from the bottom on a phone and from the right on a desktop. */
  size?: "full" | "side";
  className?: string;
}

/** A modal <dialog>: the browser keeps the focus inside, Esc closes it. */
export function Sheet({ open, onClose, title, children, size = "side", className }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className={cx(
        "fixed m-0 max-h-none max-w-none overflow-y-auto overscroll-contain bg-paper text-graphite backdrop:bg-graphite-deep/60",
        size === "full"
          ? "inset-0 h-dvh w-screen"
          : "bottom-0 left-0 right-0 top-auto max-h-[88dvh] w-full rounded-t-lg md:left-auto md:top-0 md:h-dvh md:max-h-none md:w-[28rem] md:rounded-none",
        className,
      )}
    >
      {/* Drawn only while open, so nothing hidden can be tabbed to or found by tests. */}
      {open ? (
        <>
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <p className="font-semibold">{title}</p>
            <button type="button" onClick={onClose} className="-mr-2 min-h-11 rounded-md px-3 font-semibold hover:bg-current/10">
              {t.common.close}
            </button>
          </div>
          {children}
        </>
      ) : null}
    </dialog>
  );
}
