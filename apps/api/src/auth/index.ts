import {expo} from "@better-auth/expo"
import {betterAuth} from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import {db} from '@oikura/db'
import * as schema from '@oikura/db'

export const auth = betterAuth({
    plugins: [expo()],
    trustedOrigins: ["oikura://"],
    database: drizzleAdapter(db, {
        provider: 'pg',
        schema: {
            user: schema.user,
            session: schema.session,
            account:schema.account,
            verification: schema.verification,
        },
    }),
    secret: process.env.BETTER_AUTH_SECRET!,
    basePath: '/auth',
    emailAndPassword: {
        enabled: true,
    }
})