import { z } from 'zod';
import { diningTableRefSchema, userRefSchema } from '../common/schemas.js';
import { TabStatus } from '../generated/prisma/enums.js';

export const tabTotalsSchema = z
  .object({
    subtotalCents: z.int(),
    serviceFeeCents: z.int(),
    totalCents: z.int(),
  })
  .meta({ id: 'TabTotals' });

export const openTabRequestSchema = z
  .object({
    /** Gerado pelo app (UUID v7) para que reenviar a requisição não duplique a comanda. */
    id: z.uuidv7().optional().meta({
      description:
        'UUID v7 gerado pelo app; reenviar a mesma requisição não duplica a comanda.',
    }),
    /** Sem número, o servidor usa o menor livre entre as comandas abertas. */
    number: z.int().min(1).max(9999).optional().meta({
      description:
        'Sem número, o servidor usa o menor livre entre as comandas abertas.',
    }),
    diningTableId: z.uuid().optional(),
    customerName: z.string().trim().min(1).max(80).optional(),
  })
  .meta({ id: 'OpenTabRequest' });

export type OpenTabRequest = z.infer<typeof openTabRequestSchema>;

export const updateTabRequestSchema = z
  .object({
    number: z.int().min(1).max(9999).optional(),
    /** `null` tira a comanda da mesa. */
    diningTableId: z.uuid().nullable().optional(),
    /** `null` apaga o nome do cliente. */
    customerName: z.string().trim().min(1).max(80).nullable().optional(),
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Informe ao menos um campo para alterar',
  })
  .meta({ id: 'UpdateTabRequest' });

export type UpdateTabRequest = z.infer<typeof updateTabRequestSchema>;

export const newTabItemSchema = z
  .object({
    /** Gerado pelo app (UUID v7) para que reenviar o pedido não duplique o item. */
    id: z.uuidv7().optional().meta({
      description:
        'UUID v7 gerado pelo app; reenviar o pedido não duplica o item.',
    }),
    productId: z.uuid(),
    quantity: z.int().min(1).max(99),
    notes: z.string().trim().min(1).max(140).optional(),
  })
  .meta({ id: 'NewTabItem' });

export type NewTabItem = z.infer<typeof newTabItemSchema>;

export const addTabItemsRequestSchema = z
  .object({
    /** O pedido, na ordem em que deve aparecer na comanda. */
    items: z
      .array(newTabItemSchema)
      .min(1)
      .max(50)
      .refine(
        (items) => {
          const ids = items.flatMap((item) => (item.id ? [item.id] : []));
          return new Set(ids).size === ids.length;
        },
        { message: 'Os itens do pedido não podem repetir o id' },
      ),
  })
  .meta({ id: 'AddTabItemsRequest' });

export type AddTabItemsRequest = z.infer<typeof addTabItemsRequestSchema>;

export const cancelRequestSchema = z
  .object({
    /** Motivo obrigatório (antifraude); fica gravado no item ou na comanda. */
    reason: z.string().trim().min(3).max(200),
  })
  .meta({ id: 'CancelRequest' });

export type CancelRequest = z.infer<typeof cancelRequestSchema>;

export const reopenTabRequestSchema = z
  .object({
    /** Motivo obrigatório (antifraude); fica gravado na comanda. */
    reason: z.string().trim().min(3).max(200).meta({
      description:
        'Por que a comanda fechada foi reaberta (3 a 200 caracteres).',
    }),
  })
  .meta({
    id: 'ReopenTabRequest',
    description:
      'Reabre uma comanda fechada. Se a mesa dela foi desativada, a comanda volta sem mesa.',
  });

export type ReopenTabRequest = z.infer<typeof reopenTabRequestSchema>;

export const closeTabRequestSchema = z
  .object({
    /** `false` dispensa a taxa de serviço (fica 0 nos totais congelados). */
    includeServiceFee: z.boolean().default(true).meta({
      description:
        'Padrão true. false dispensa a taxa de serviço (fica 0 nos totais).',
    }),
  })
  // Sem corpo: fecha com a taxa.
  .prefault({})
  .meta({ id: 'CloseTabRequest' });

export type CloseTabRequest = z.infer<typeof closeTabRequestSchema>;

export const tabItemSchema = z
  .object({
    id: z.uuid(),
    productId: z.uuid(),
    productName: z.string(),
    quantity: z.int(),
    unitPriceCents: z.int(),
    /** `quantity × unitPriceCents`, mesmo se o item foi cancelado. */
    totalCents: z.int(),
    notes: z.string().nullable(),
    createdAt: z.iso.datetime(),
    createdBy: userRefSchema,
    canceledAt: z.iso.datetime().nullable(),
    canceledBy: userRefSchema.nullable(),
    cancelReason: z.string().nullable(),
  })
  .meta({ id: 'TabItem' });

export type TabItem = z.infer<typeof tabItemSchema>;

export const tabSummarySchema = z
  .object({
    id: z.uuid(),
    number: z.int(),
    status: z.enum(TabStatus),
    diningTable: diningTableRefSchema.nullable(),
    customerName: z.string().nullable(),
    openedAt: z.iso.datetime(),
    openedBy: userRefSchema,
    closedAt: z.iso.datetime().nullable(),
    /** Linhas de item não canceladas. */
    activeItemCount: z.int(),
    /** OPEN: pré-conta com a taxa sugerida; CLOSED: valores congelados; CANCELED: zeros. */
    totals: tabTotalsSchema,
  })
  .meta({ id: 'TabSummary' });

export type TabSummary = z.infer<typeof tabSummarySchema>;

export const tabDetailSchema = tabSummarySchema
  .extend({
    /** Por ordem de lançamento, incluindo os cancelados. */
    items: z.array(tabItemSchema),
    closedBy: userRefSchema.nullable(),
    cancelReason: z.string().nullable(),
    /** Última reabertura (só ADMIN reabre comanda fechada); `null` se nunca foi reaberta. */
    reopenedAt: z.iso.datetime().nullable().meta({
      description:
        'Quando a comanda foi reaberta pela última vez; null se nunca foi.',
    }),
    reopenedBy: userRefSchema.nullable(),
    reopenReason: z.string().nullable(),
  })
  .meta({ id: 'TabDetail' });

export type TabDetail = z.infer<typeof tabDetailSchema>;

// Sem `.meta({ id })`: com id o schema vira `$ref` e o Swagger deixa de
// expandi-lo em parâmetros de query (a rota ficava com `parameters: []`).
export const listTabsQuerySchema = z
  .object({
    /** Padrão `OPEN`: todas as abertas, por número. Os demais são o histórico, paginado. */
    status: z.enum(TabStatus).default('OPEN'),
    diningTableId: z.uuid().optional(),
    number: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    /** `id` do último item da página anterior (só no histórico). */
    cursor: z.uuid().optional(),
    closedFrom: z.iso.datetime({ offset: true }).optional().meta({
      description:
        'Só no histórico (CLOSED/CANCELED): encerradas a partir deste instante (inclusive).',
    }),
    closedTo: z.iso.datetime({ offset: true }).optional().meta({
      description:
        'Só no histórico (CLOSED/CANCELED): encerradas antes deste instante (exclusivo).',
    }),
  })
  .refine(
    (query) =>
      query.status !== 'OPEN' ||
      (query.closedFrom === undefined && query.closedTo === undefined),
    {
      message: 'closedFrom e closedTo só valem com status CLOSED ou CANCELED',
      path: ['status'],
    },
  )
  .refine(
    (query) =>
      query.closedFrom === undefined ||
      query.closedTo === undefined ||
      Date.parse(query.closedFrom) < Date.parse(query.closedTo),
    { message: 'closedFrom deve ser anterior a closedTo', path: ['closedTo'] },
  );

export type ListTabsQuery = z.infer<typeof listTabsQuerySchema>;

export const tabPageSchema = z
  .object({
    items: z.array(tabSummarySchema),
    /** `null` quando não há mais páginas (sempre `null` para `OPEN`). */
    nextCursor: z.uuid().nullable(),
  })
  .meta({ id: 'TabPage' });

export type TabPage = z.infer<typeof tabPageSchema>;
