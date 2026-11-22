import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { product } from './catalog';
import { household, location } from './household';

export const stockState = pgEnum('stock_state', [
  'draft',
  'active',
  'opened',
  'consumed',
  'expired',
]);

export const stockItem = pgTable(
  'stock_item',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => product.id, { onDelete: 'no action' }),
    locationId: uuid('location_id').references(() => location.id, {
      onDelete: 'no action',
    }),
    state: stockState('state').default('draft').notNull(),
    quantity: integer('quantity').default(1).notNull(),
    expiresOn: date('expires_on', { mode: 'string' }),
    purchasedAt: timestamp('purchased_at'),
    openedAt: timestamp('opened_at'),
    // La caducidad que tenía antes de abrirla, para poder volver a cerrarla y recuperarla.
    expiresOnBeforeOpening: date('expires_on_before_opening', { mode: 'string' }),
    // Desde cuándo está congelado. Mientras lo esté, la caducidad no corre.
    frozenAt: timestamp('frozen_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at')
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [
    index('stock_item_household_state_idx').on(t.householdId, t.state),
    index('stock_item_household_expiry_idx').on(t.householdId, t.expiresOn),
    index('stock_item_product_idx').on(t.productId),
    check(
      'stock_item_not_draft_has_location',
      sql`${t.state} = 'draft' or ${t.locationId} is not null`,
    ),
    check('stock_item_quantity_positive', sql`${t.quantity} > 0`),
  ],
);