"use client";

import type { ReactNode } from "react";
import { ActionForm } from "@/components/action-form";

type Result = { ok: true; message?: string } | { ok: false; error: string } | null;

/** A form that asks "are you sure?" in the reader's language before it is sent. */
export function ConfirmForm({
  action,
  question,
  className,
  children,
}: {
  action: (prev: Result, form: FormData) => Promise<Result>;
  question: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className="contents"
      // Capture phase: stop the form before ActionForm sends it.
      onSubmitCapture={(e) => {
        if (!window.confirm(question)) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <ActionForm action={action} className={className} successMessage="removed">
        {children}
      </ActionForm>
    </div>
  );
}
