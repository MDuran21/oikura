import { asc, eq, location } from '@oikura/db'
import { householdProcedure, router } from '../init'

export const locationRouter = router({
  list: householdProcedure.query(({ ctx }) =>
    ctx.db
      .select({ id: location.id, name: location.name, kind: location.kind })
      .from(location)
      .where(eq(location.householdId, ctx.household.id))
      .orderBy(asc(location.createdAt)),
  ),
})
