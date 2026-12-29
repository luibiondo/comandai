"use client";

import { useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api-error";
import { errorMessage } from "@/lib/messages";

export type FieldErrors = Record<string, string | undefined>;
export type CodeFields = Record<string, string>;

/** Erro de validação local, mostrado no campo. */
export class FieldError extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
    this.name = "FieldError";
  }
}

export function useFormSubmit(submit: (data: FormData) => Promise<unknown>, codeFields: CodeFields = {}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // Barra o segundo envio antes de a tela redesenhar com o botão desligado.
  const busy = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Diálogos ficam em portais, mas o evento do React sobe até o formulário de fora.
    event.stopPropagation();
    if (busy.current) return;
    busy.current = true;
    const data = new FormData(event.currentTarget);
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      await submit(data);
    } catch (failure) {
      const field = failure instanceof ApiError && failure.code ? codeFields[failure.code] : undefined;
      if (failure instanceof FieldError) setFieldErrors({ [failure.field]: failure.message });
      else if (field) setFieldErrors({ [field]: errorMessage(failure) });
      else setError(errorMessage(failure));
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return { handleSubmit, saving, error, fieldErrors };
}
