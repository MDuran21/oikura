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
    session: {
        // En el móvil la sesión dura 30 días desde el último uso (se renueva sola al usar la app).
        expiresIn: 60 * 60 * 24 * 30,
        // La sesión va firmada en una cookie (session_data) y, mientras no caduque, se valida sin ir a
        // la base de datos. Cuando caduca se vuelve a mirar en la base de datos como siempre.
        // Contrapartida: si se cierra una sesión desde otro dispositivo, aquí sigue valiendo hasta 5 min.
        cookieCache: {
            enabled: true,
            maxAge: 5 * 60,
        },
    },
    emailAndPassword: {
        enabled: true,
    }
})