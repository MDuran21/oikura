import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import { household, location } from './household';

export const productCategory = pgEnum('product_category', ['food', 'non_food']);
export const productStatus = pgEnum('product_status', ['draft', 'confirmed']);
export const productOrigin = pgEnum('product_origin', ['manual', 'list', 'ticket']);
export const stockLevel = pgEnum('stock_level', ['ok', 'low', 'out']);
// reading: se están leyendo sus fotos. review: leído y emparejado, esperando a que lo revises.
// applied: ya se aplicó a su compra. discarded: lo descartaste (se puede subir otro).
export const ticketStatus = pgEnum('ticket_status', ['reading', 'review', 'applied', 'discarded']);

export const store = pgTable(
  'store',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    // Cuándo se pulsó "Empezar compra". Con valor, la lista está en modo comprando.
    shoppingStartedAt: timestamp('shopping_started_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('store_household_name_uq').on(t.householdId, t.name)],
);

export const product = pgTable(
  'product',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    storeId: uuid('store_id')
      .notNull()
      .references(() => store.id, { onDelete: 'no action' }),
    defaultLocationId: uuid('default_location_id').references(() => location.id, {
      onDelete: 'no action',
    }),
    name: text('name').notNull(),
    // Un emoji que identifica el producto (propuesto por la IA o elegido a mano). Opcional.
    emoji: text('emoji'),
    category: productCategory('category').default('food').notNull(),
    status: productStatus('status').default('draft').notNull(),
    origin: productOrigin('origin').default('manual').notNull(),
    level: stockLevel('level'),
    // Opcionales: duración estimada si el producto no trae fecha, y días que dura una vez abierto.
    shelfLifeDays: integer('shelf_life_days'),
    openedShelfLifeDays: integer('opened_shelf_life_days'),
    // Si tiene valor, el producto es una sugerencia de compra: se pone cuando se acaba o se tira
    // lo último que quedaba, y se quita al apuntarlo en la lista o al descartarlo.
    suggestedAt: timestamp('suggested_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    uniqueIndex('product_store_name_uq').on(t.storeId, t.name),
    check(
      'product_confirmed_food_has_location',
      sql`${t.status} <> 'confirmed' or ${t.category} = 'non_food' or ${t.defaultLocationId} is not null`,
    ),
    check(
      'product_level_only_for_non_food',
      sql`(${t.category} = 'non_food') = (${t.level} is not null)`,
    ),
  ],
);

export const productAlias = pgTable(
  'product_alias',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'cascade' }),
    storeId: uuid('store_id')
      .notNull()
      .references(() => store.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    normalizedName: text('normalized_name').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('product_alias_store_name_uq').on(t.storeId, t.normalizedName),
    index('product_alias_product_idx').on(t.productId),
  ],
);

// Una compra: lo que llevabas en el carro al pulsar "Terminar compra" en una cesta. Sus líneas se
// ordenan (pasan al inventario) y, si quieres, se comprueban con su ticket. Abierta mientras no se
// cierre: se cierra sola cuando está todo ordenado y su ticket aplicado, o a mano si no hubo ticket.
export const purchase = pgTable(
  'purchase',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    storeId: uuid('store_id')
      .notNull()
      .references(() => store.id, { onDelete: 'cascade' }),
    finishedAt: timestamp('finished_at').defaultNow().notNull(),
    closedAt: timestamp('closed_at'),
  },
  (t) => [index('purchase_store_idx').on(t.storeId), index('purchase_household_idx').on(t.householdId)],
);

// Lo que se leyó de una foto: cada línea tal cual sale impresa y cuántas unidades.
export type TicketPageLine = { name: string; quantity: number };
// Trabajo en curso sobre el ticket (una petición leyendo una foto o emparejando). Si la petición muere
// sin terminar, se da por caducado pasado un rato y se puede volver a intentar.
export type TicketJob = { kind: 'photo'; index: number } | { kind: 'pair' };
export type TicketError = { code: string; photo?: number };
export type TicketTarget = { kind: 'line' | 'product'; id: string; name: string } | null;
export type TicketItem = {
  index: number;
  rawName: string;
  quantity: number;
  confidence: 'certain' | 'high' | 'low' | 'none';
  target: TicketTarget;
};
export type TicketChoice =
  | { kind: 'line' | 'product'; id: string; name: string }
  | { kind: 'new' }
  | { kind: 'ignore' };
// Lo que vas decidiendo en la revisión, por número de línea del ticket. Se guarda sobre la marcha.
export type TicketReviewState = {
  choices: Record<string, TicketChoice>;
  confirmed: number[];
  quantities: Record<string, number>;
};

// El ticket de una compra. Se guarda entero en el servidor (menos las fotos, que no se guardan) para
// que salir de la pantalla o cerrar la app no pierda nada: lo leído, lo emparejado y lo revisado.
export const ticket = pgTable(
  'ticket',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    purchaseId: uuid('purchase_id')
      .notNull()
      .references(() => purchase.id, { onDelete: 'cascade' }),
    status: ticketStatus('status').default('reading').notNull(),
    // Una entrada por foto prevista: lo leído de ella, o null si aún no se ha leído.
    pages: jsonb('pages').$type<(TicketPageLine[] | null)[]>().notNull(),
    job: jsonb('job').$type<TicketJob>(),
    jobStartedAt: timestamp('job_started_at'),
    error: jsonb('error').$type<TicketError>(),
    items: jsonb('items').$type<TicketItem[]>(),
    review: jsonb('review').$type<TicketReviewState>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    // Un solo ticket vivo (no descartado) por compra: se lee, se revisa y se aplica una vez.
    uniqueIndex('ticket_purchase_live_uq').on(t.purchaseId).where(sql`${t.status} <> 'discarded'`),
  ],
);

// Una línea de la lista de la compra de una cesta. Es solo texto hasta que se identifica:
// `productId` se rellena si coincide con un molde (o lo apuntaste desde el catálogo), y si
// no, el producto se crea al ordenar la compra. Al terminar la compra, lo cogido queda con
// `purchasedAt` ("por ordenar") y lo no cogido sigue apuntado para la próxima.
export const listItem = pgTable(
  'list_item',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    storeId: uuid('store_id')
      .notNull()
      .references(() => store.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => product.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    normalizedName: text('normalized_name').notNull(),
    quantity: integer('quantity').default(1).notNull(),
    inCart: boolean('in_cart').default(false).notNull(),
    // Caducidad apuntada en la tienda para esta línea (opcional); se usa al ordenar la compra.
    expiresOn: date('expires_on', { mode: 'string' }),
    purchasedAt: timestamp('purchased_at'),
    // La compra a la que pertenece una línea ya comprada. Va siempre junto a `purchasedAt`.
    purchaseId: uuid('purchase_id').references(() => purchase.id, { onDelete: 'cascade' }),
    // Cuándo se ordenó una línea ya comprada (pasó al inventario o se ignoró). Sin valor = por ordenar.
    sortedAt: timestamp('sorted_at'),
    // Cómo salía en el ticket lo que apuntaba a esta línea cuando aún no tenía producto (producto nuevo o
    // línea suelta). Al crearle el producto o asociarla a uno, se guardan como sus alias y se vacía.
    ticketNames: text('ticket_names').array().notNull().default(sql`'{}'::text[]`),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    index('list_item_store_idx').on(t.storeId),
    uniqueIndex('list_item_store_active_name_uq')
      .on(t.storeId, t.normalizedName)
      .where(sql`${t.purchasedAt} is null`),
    check('list_item_quantity_positive', sql`${t.quantity} > 0`),
    check('list_item_purchase_matches', sql`(${t.purchasedAt} is null) = (${t.purchaseId} is null)`),
    index('list_item_purchase_idx').on(t.purchaseId),
  ],
);
