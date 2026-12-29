"use client";

import Add from "@mui/icons-material/Add";
import Delete from "@mui/icons-material/DeleteOutlined";
import Remove from "@mui/icons-material/Remove";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Schemas } from "@/api/types";
import { EmptyState, PageHeader, QueryView } from "@/components/page";
import { useTab, useTabAction } from "@/features/tabs/queries";
import { api, unwrap } from "@/lib/api-client";
import { ApiError, isBusinessRejection } from "@/lib/api-error";
import { errorMessage } from "@/lib/messages";
import { formatCents } from "@/lib/money";
import { addProduct, cartSubtotal, markUnavailable, MAX_QUANTITY, normalize, removeLine, setNotes, setQuantity, toRequest, type CartLine, type CatalogProduct } from "./cart";

export function OrderPage({ id }: { id: string }) {
  const router = useRouter();
  const run = useTabAction();
  const tab = useTab(id);
  const catalog = useQuery({ queryKey: ["catalog"], queryFn: () => unwrap(api.GET("/catalog")) });
  const [cart, setCart] = useState<CartLine[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [sending, setSending] = useState(false);
  /** Pedido sem resposta: a API pode tê-lo gravado, então só dá para reenviar igual ou descartar. */
  const [pending, setPending] = useState<Schemas["AddTabItemsRequest"] | null>(null);
  const busy = useRef(false);
  const locked = sending || pending !== null;

  useEffect(() => {
    if (cart.length === 0) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [cart.length]);

  async function send() {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setError(null);
    const body = pending ?? toRequest(cart);
    try {
      await run(api.POST("/tabs/{id}/items", { params: { path: { id } }, body }));
      setCart([]);
      router.push(`/comandas/${id}`);
    } catch (failure) {
      setError(failure);
      setPending(isBusinessRejection(failure) ? null : body);
      if (failure instanceof ApiError && failure.code === "PRODUCT_UNAVAILABLE") {
        setCart((lines) => markUnavailable(lines, failure.productIds));
        void catalog.refetch();
      }
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  function discard() {
    setCart([]);
    setPending(null);
    setError(null);
  }

  return (
    <>
      <PageHeader title={tab.data ? `Lançar na comanda ${tab.data.number}` : "Lançar itens"}>
        <Button component={NextLink} href={`/comandas/${id}`}>
          Voltar para a comanda
        </Button>
      </PageHeader>
      {tab.data && tab.data.status !== "OPEN" && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Esta comanda não está mais aberta.
        </Alert>
      )}
      <Box sx={{ display: "grid", gap: 3, alignItems: "start", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 3fr) minmax(300px, 2fr)" } }}>
        <QueryView query={catalog}>
          {(data) => <CatalogList catalog={data} disabled={locked} onPick={(product) => setCart((lines) => addProduct(lines, product))} />}
        </QueryView>
        <Paper component="section" aria-label="Pedido" sx={{ p: 2.5, position: { md: "sticky" }, top: { md: 24 } }}>
          <Stack spacing={2}>
            <Typography variant="h2">Pedido</Typography>
            {error !== null && <Alert severity="error">{errorMessage(error)}</Alert>}
            {cart.length === 0 ? (
              <Typography sx={{ color: "text.secondary" }}>Toque nos produtos para montar o pedido.</Typography>
            ) : (
              <Stack divider={<Divider />}>
                {cart.map((line) => (
                  <Line key={line.id} line={line} disabled={locked} onChange={setCart} />
                ))}
              </Stack>
            )}
            <Stack direction="row" sx={{ justifyContent: "space-between" }}>
              <Typography>Subtotal estimado</Typography>
              <Typography sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{formatCents(cartSubtotal(cart))}</Typography>
            </Stack>
            <Button variant="contained" size="large" onClick={() => void send()} disabled={sending || cart.length === 0 || cart.some((line) => line.unavailable)}>
              {pending ? "Tentar de novo" : "Enviar pedido"}
            </Button>
            {pending && (
              <Button onClick={discard} disabled={sending}>
                Descartar pedido
              </Button>
            )}
          </Stack>
        </Paper>
      </Box>
    </>
  );
}

function CatalogList({ catalog, disabled, onPick }: { catalog: Schemas["Catalog"]; disabled: boolean; onPick: (product: CatalogProduct) => void }) {
  const [search, setSearch] = useState("");
  const term = normalize(search);
  const found = catalog.products.filter((product) => normalize(product.name).includes(term));
  const known = new Set(catalog.categories.map((category) => category.id));
  const groups = [
    ...catalog.categories.map(({ id, name }) => ({ id, name, products: found.filter((product) => product.categoryId === id) })),
    { id: "none", name: "Outros", products: found.filter((product) => !product.categoryId || !known.has(product.categoryId)) },
  ].filter((group) => group.products.length > 0);
  return (
    <Stack spacing={3}>
      <TextField label="Buscar no cardápio" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
      {groups.length === 0 && <EmptyState>{term ? "Nenhum produto encontrado." : "O cardápio está vazio."}</EmptyState>}
      {groups.map((group) => (
        <Box component="section" key={group.id}>
          <Typography variant="h2" sx={{ mb: 1 }}>
            {group.name}
          </Typography>
          <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
            {group.products.map((product) => (
              <Paper key={product.id} component={ButtonBase} disabled={disabled} onClick={() => onPick(product)} sx={{ font: "inherit", p: 1.5, display: "flex", justifyContent: "space-between", gap: 1, textAlign: "left", opacity: disabled ? 0.5 : 1, "&:hover, &.Mui-focusVisible": { borderColor: "primary.main" } }}>
                <span>{product.name}</span>
                <Box component="span" sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", color: "text.secondary" }}>
                  {formatCents(product.priceCents)}
                </Box>
              </Paper>
            ))}
          </Box>
        </Box>
      ))}
    </Stack>
  );
}

function Line({ line, disabled, onChange }: { line: CartLine; disabled: boolean; onChange: (update: (cart: CartLine[]) => CartLine[]) => void }) {
  const { id, product, quantity } = line;
  return (
    <Box sx={{ py: 1.5 }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1 }}>
        <Typography>{product.name}</Typography>
        {line.unavailable && <Chip size="small" color="error" label="Indisponível" />}
      </Stack>
      <Stack direction="row" sx={{ alignItems: "center", gap: 0.5, my: 0.5 }}>
        <IconButton size="small" aria-label={`Menos um ${product.name}`} disabled={disabled || quantity <= 1} onClick={() => onChange((cart) => setQuantity(cart, id, quantity - 1))}>
          <Remove fontSize="small" />
        </IconButton>
        <Typography sx={{ minWidth: 28, textAlign: "center", fontVariantNumeric: "tabular-nums" }}>{quantity}</Typography>
        <IconButton size="small" aria-label={`Mais um ${product.name}`} disabled={disabled || quantity >= MAX_QUANTITY} onClick={() => onChange((cart) => setQuantity(cart, id, quantity + 1))}>
          <Add fontSize="small" />
        </IconButton>
        <Box sx={{ flex: 1 }} />
        <IconButton size="small" aria-label={`Remover ${product.name}`} disabled={disabled} onClick={() => onChange((cart) => removeLine(cart, id))}>
          <Delete fontSize="small" />
        </IconButton>
      </Stack>
      <TextField label="Observação" value={line.notes} disabled={disabled} onChange={(event) => onChange((cart) => setNotes(cart, id, event.target.value))} slotProps={{ htmlInput: { maxLength: 140, "aria-label": `Observação de ${product.name}` } }} />
    </Box>
  );
}
