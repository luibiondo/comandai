const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 8580 -> "R$ 85,80". */
export function formatCents(cents: number): string {
  return BRL.format(cents / 100);
}

/** 1250 -> "12,50", para preencher campos de edição. */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

/** Lê um valor digitado no formato brasileiro. Devolve centavos ou `null` se for inválido. */
export function parseMoney(text: string): number | null {
  const value = text.replace(/^\s*R\$\s*/, "").trim();
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(value)) return null;
  const [reais, cents = ""] = value.replaceAll(".", "").split(",");
  return Number(reais) * 100 + Number(cents.padEnd(2, "0"));
}
