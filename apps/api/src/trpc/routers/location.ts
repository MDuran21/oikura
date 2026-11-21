import { asc, eq, location, sql } from '@oikura/db'
import { householdProcedure, router } from '../init'

export const locationRouter = router({
  list: householdProcedure.query(({ ctx }) =>
    ctx.db
      .select({ id: location.id, name: location.name, kind: location.kind })
      .from(location)
      .where(eq(location.householdId, ctx.household.id))
      .orderBy(
        sql`case ${location.kind} when 'pantry' then 1 when 'fridge' then 2 when 'freezer' then 3 else 4 end`,
        asc(location.createdAt),
      ),
  ),
})
