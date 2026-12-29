import { FieldError } from "@/components/use-form-submit";

export function readText(data: FormData, field: string): string {
  return String(data.get(field) ?? "").trim();
}

export function requireText(data: FormData, field: string, label: string, min = 1): string {
  const value = readText(data, field);
  if (!value) throw new FieldError(field, `Informe ${label}.`);
  if (value.length < min) throw new FieldError(field, `Use pelo menos ${min} caracteres.`);
  return value;
}

export function requireInteger(data: FormData, field: string, min: number, max: number): number {
  const text = readText(data, field);
  const value = Number(text);
  if (!/^\d+$/.test(text) || value < min || value > max)
    throw new FieldError(field, `Informe um número inteiro de ${min} a ${max}.`);
  return value;
}

/** Senhas vão como foram digitadas, sem tirar espaços. */
export function requirePassword(data: FormData, field: string): string {
  const value = String(data.get(field) ?? "");
  if (value.length < 8) throw new FieldError(field, "Use pelo menos 8 caracteres.");
  return value;
}

export function requireEmail(data: FormData, field = "email"): string {
  const value = requireText(data, field, "o e-mail");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new FieldError(field, "E-mail inválido.");
  return value;
}
