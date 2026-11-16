import {index, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const householdRole = pgEnum('household_role', ['owner', 'member']);
export const locationKind = pgEnum('location_kind', ['fridge', 'freezer', 'pantry', 'other']);

export const household = pgTable('household', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at')
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const householdMember = pgTable(
  'household_member',
  {
    householdId: uuid('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: householdRole('role').default('member').notNull(),
    joinedAt: timestamp('joined_at').defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.householdId, t.userId] }),
    index('household_member_user_idx').on(t.userId),
  ],
);

export const location = pgTable(
  'location',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    householdId: uuid('household_id')
      .notNull()
      .references(() => household.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    kind: locationKind('kind').default('other').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('location_household_name_uq').on(t.householdId, t.name)],
);