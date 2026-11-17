import { eq, household, householdMember } from '@oikura/db'
import type { db } from '@oikura/db'

type Executor = Pick<typeof db, 'select'>

export type Membership = {
  id: string
  name: string
  role: 'owner' | 'member'
}

export async function findMembership(
  executor: Executor,
  userId: string,
): Promise<Membership | null> {
  const [row] = await executor
    .select({
      id: household.id,
      name: household.name,
      role: householdMember.role,
    })
    .from(householdMember)
    .innerJoin(household, eq(household.id, householdMember.householdId))
    .where(eq(householdMember.userId, userId))
    .orderBy(householdMember.joinedAt)
    .limit(1)

  return row ?? null
}
