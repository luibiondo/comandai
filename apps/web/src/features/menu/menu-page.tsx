"use client";

import Delete from "@mui/icons-material/DeleteOutlined";
import Edit from "@mui/icons-material/EditOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Category, Product } from "@/api/types";
import { DataTable } from "@/components/data-table";
import { FieldError, FormDialog } from "@/components/form-dialog";
import { EmptyState, PageHeader, QueryView } from "@/components/page";
import { normalize } from "@/features/ordering/cart";
import { api, unwrap } from "@/lib/api-client";
import { readText, requireInteger, requireText } from "@/lib/form";
import { errorMessage } from "@/lib/messages";
import { centsToInput, formatCents, parseMoney } from "@/lib/money";
import { useAction, useRowAction } from "@/lib/use-action";

type Dialog = { type: "product"; product?: Product } | { type: "category"; category?: Category } | { type: "delete"; category: Category };
const MAX_PRICE_CENTS = 10_000_000;

export function MenuPage() {
  const categories = useQuery({ queryKey: ["categories"], queryFn: () => unwrap(api.GET("/categories")) });
  const products = useQuery({ queryKey: ["products"], queryFn: () => unwrap(api.GET("/products")) });
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);
  return (
    <>
      <PageHeader title="Cardápio">
        <Button variant="outlined" onClick={() => setDialog({ type: "category" })}>
          Nova categoria
        </Button>
        <Button variant="contained" onClick={() => setDialog({ type: "product" })}>
          Novo produto
        </Button>
      </PageHeader>
      <Box sx={{ display: "grid", gap: 3, alignItems: "start", gridTemplateColumns: { xs: "1fr", lg: "280px minmax(0, 1fr)" } }}>
        <QueryView query={categories}>{(data) => <CategoryList categories={data} onDialog={setDialog} />}</QueryView>
        <Box sx={{ minWidth: 0 }}>
          <QueryView query={products}>
            {(data) => <ProductTable products={data} categories={categories.data ?? []} onEdit={(product) => setDialog({ type: "product", product })} />}
          </QueryView>
        </Box>
      </Box>
      {dialog?.type === "product" && <ProductDialog product={dialog.product} categories={categories.data ?? []} onClose={close} />}
      {dialog?.type === "category" && <CategoryDialog category={dialog.category} nextOrder={Math.max(-1, ...(categories.data ?? []).map((c) => c.sortOrder)) + 1} onClose={close} />}
      {dialog?.type === "delete" && <DeleteCategoryDialog category={dialog.category} onClose={close} />}
    </>
  );
}

function CategoryList({ categories, onDialog }: { categories: Category[]; onDialog: (dialog: Dialog) => void }) {
  return (
    <Paper component="section" aria-label="Categorias" sx={{ p: 2 }}>
      <Typography variant="h2" sx={{ mb: 1 }}>
        Categorias
      </Typography>
      {categories.length === 0 && <Typography sx={{ color: "text.secondary" }}>Nenhuma categoria.</Typography>}
      {categories.map((category) => (
        <Stack key={category.id} direction="row" sx={{ alignItems: "center" }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap>{category.name}</Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {category.productCount === 1 ? "1 produto" : `${category.productCount} produtos`}
            </Typography>
          </Box>
          <IconButton size="small" aria-label={`Editar ${category.name}`} onClick={() => onDialog({ type: "category", category })}>
            <Edit fontSize="small" />
          </IconButton>
          <IconButton size="small" aria-label={`Excluir ${category.name}`} onClick={() => onDialog({ type: "delete", category })}>
            <Delete fontSize="small" />
          </IconButton>
        </Stack>
      ))}
    </Paper>
  );
}

function ProductTable({ products, categories, onEdit }: { products: Product[]; categories: Category[]; onEdit: (product: Product) => void }) {
  const run = useAction("products", "categories", "catalog");
  const row = useRowAction();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [inactive, setInactive] = useState(false);
  const names = new Map(categories.map((category) => [category.id, category.name]));
  const visible = products.filter(
    (product) =>
      (inactive || product.isActive) &&
      normalize(product.name).includes(normalize(search)) &&
      (!categoryId || (categoryId === "none" ? !product.categoryId : product.categoryId === categoryId)),
  );
  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 2, alignItems: { sm: "center" } }}>
        <TextField label="Buscar produto" type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
        <TextField select label="Categoria" value={categoryId} onChange={(event) => setCategoryId(event.target.value)} slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}>
          <MenuItem value="">Todas</MenuItem>
          <MenuItem value="none">Sem categoria</MenuItem>
          {categories.map((category) => (
            <MenuItem key={category.id} value={category.id}>
              {category.name}
            </MenuItem>
          ))}
        </TextField>
        <FormControlLabel sx={{ flexShrink: 0 }} label="Mostrar desativados" control={<Switch checked={inactive} onChange={(event) => setInactive(event.target.checked)} />} />
      </Stack>
      {row.error !== null && <Alert severity="error">{errorMessage(row.error)}</Alert>}
      {visible.length === 0 ? (
        <EmptyState>{products.length === 0 ? "Cadastre o primeiro produto do cardápio." : "Nenhum produto com esse filtro."}</EmptyState>
      ) : (
        <DataTable
          label="Produtos"
          rows={visible}
          rowKey={(product) => product.id}
          dimmed={(product) => !product.isActive}
          columns={[
            { header: "Produto", render: (product) => (product.isActive ? product.name : `${product.name} (desativado)`) },
            { header: "Categoria", render: (product) => (product.categoryId && names.get(product.categoryId)) || "—" },
            { header: "Preço", numeric: true, render: (product) => formatCents(product.priceCents) },
            {
              header: "Ações",
              actions: true,
              render: (product) => (
                <>
                  <Button size="small" onClick={() => onEdit(product)}>
                    Editar
                  </Button>
                  <Button size="small" color="inherit" disabled={row.busyId !== null} onClick={() => void row.run(product.id, () => run(api.PATCH("/products/{id}", { params: { path: { id: product.id } }, body: { isActive: !product.isActive } })))}>
                    {product.isActive ? "Desativar" : "Ativar"}
                  </Button>
                </>
              ),
            },
          ]}
        />
      )}
    </Stack>
  );
}

function ProductDialog({ product, categories, onClose }: { product?: Product; categories: Category[]; onClose: () => void }) {
  const run = useAction("products", "categories", "catalog");
  async function submit(data: FormData) {
    const name = requireText(data, "name", "o nome");
    const priceCents = parseMoney(readText(data, "price"));
    if (priceCents === null || priceCents > MAX_PRICE_CENTS) throw new FieldError("price", "Informe um preço, como 12,50.");
    const categoryId = readText(data, "categoryId");
    const description = readText(data, "description");
    if (product) {
      // Na edição, `null` limpa o campo; na criação, a API só aceita omitir.
      const body = { name, priceCents, categoryId: categoryId || null, description: description || null };
      await run(api.PATCH("/products/{id}", { params: { path: { id: product.id } }, body }));
    } else {
      await run(api.POST("/products", { body: { name, priceCents, ...(categoryId && { categoryId }), ...(description && { description }) } }));
    }
  }
  const categoryId = categories.some((category) => category.id === product?.categoryId) ? product?.categoryId : "";
  return (
    <FormDialog open title={product ? "Editar produto" : "Novo produto"} submitLabel="Salvar" onClose={onClose} onSubmit={submit} codeFields={{ CATEGORY_NOT_FOUND: "categoryId" }}>
      {(errors) => (
        <>
          <TextField name="name" label="Nome" autoFocus defaultValue={product?.name} error={!!errors.name} helperText={errors.name} slotProps={{ htmlInput: { maxLength: 80 } }} />
          <TextField name="price" label="Preço (R$)" defaultValue={product && centsToInput(product.priceCents)} error={!!errors.price} helperText={errors.price} slotProps={{ htmlInput: { inputMode: "decimal" } }} />
          <TextField select name="categoryId" label="Categoria" defaultValue={categoryId ?? ""} error={!!errors.categoryId} helperText={errors.categoryId} slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}>
            <MenuItem value="">Sem categoria</MenuItem>
            {categories.map((category) => (
              <MenuItem key={category.id} value={category.id}>
                {category.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField name="description" label="Descrição (opcional)" multiline maxRows={5} defaultValue={product?.description ?? ""} slotProps={{ htmlInput: { maxLength: 500 } }} />
        </>
      )}
    </FormDialog>
  );
}

function CategoryDialog({ category, nextOrder, onClose }: { category?: Category; nextOrder: number; onClose: () => void }) {
  const run = useAction("categories", "catalog");
  async function submit(data: FormData) {
    const body = { name: requireText(data, "name", "o nome"), sortOrder: requireInteger(data, "sortOrder", 0, 9999) };
    await (category ? run(api.PATCH("/categories/{id}", { params: { path: { id: category.id } }, body })) : run(api.POST("/categories", { body })));
  }
  return (
    <FormDialog open title={category ? "Editar categoria" : "Nova categoria"} submitLabel="Salvar" onClose={onClose} onSubmit={submit} codeFields={{ CATEGORY_NAME_IN_USE: "name" }}>
      {(errors) => (
        <>
          <TextField name="name" label="Nome" autoFocus defaultValue={category?.name} error={!!errors.name} helperText={errors.name} slotProps={{ htmlInput: { maxLength: 60 } }} />
          <TextField name="sortOrder" label="Posição" defaultValue={category?.sortOrder ?? Math.min(nextOrder, 9999)} error={!!errors.sortOrder} helperText={errors.sortOrder ?? "As menores aparecem primeiro no cardápio."} slotProps={{ htmlInput: { inputMode: "numeric" } }} />
        </>
      )}
    </FormDialog>
  );
}

function DeleteCategoryDialog({ category, onClose }: { category: Category; onClose: () => void }) {
  const run = useAction("categories", "products", "catalog");
  const { productCount: count } = category;
  return (
    <FormDialog open title={`Excluir ${category.name}?`} submitLabel="Excluir" submitColor="error" onClose={onClose} onSubmit={() => run(api.DELETE("/categories/{id}", { params: { path: { id: category.id } } }))}>
      {() => (
        <Typography>
          {count === 0 ? "A categoria está vazia." : `${count === 1 ? "1 produto ficará" : `${count} produtos ficarão`} sem categoria.`} Não dá para desfazer.
        </Typography>
      )}
    </FormDialog>
  );
}
