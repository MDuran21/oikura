# Oikura

Aplicación Android para gestionar el inventario de comida y productos de un hogar y sus listas de la compra por supermercado. Lo que se compra pasa al inventario con su ubicación y su fecha de caducidad; la app avisa de lo que caduca pronto y sugiere volver a comprar lo que se acaba. Opcionalmente, una foto del ticket se lee con IA para comprobar la compra y aprender cómo nombra cada supermercado a cada producto.

Trabajo Fin de Grado del CFGS de Desarrollo de Aplicaciones Multiplataforma (DAM) · Miquel Duran Dawson · Curso 2025-2026.

## Estructura del monorepo

Monorepo con [Turborepo](https://turborepo.dev) y [pnpm](https://pnpm.io), todo en TypeScript.

| Carpeta | Paquete | Qué contiene |
| --- | --- | --- |
| `apps/mobile` | `@oikura/mobile` | App Android con Expo SDK 58, React Native 0.88, expo-router, Uniwind e i18next (español e inglés). |
| `apps/api` | `@oikura/api-server` | API con Hono, tRPC y Better Auth. Corre en local con Node y en producción en AWS Lambda. La IA (OpenAI) vive en `src/ai`. |
| `packages/db` | `@oikura/db` | Esquema de PostgreSQL con Drizzle ORM y sus migraciones (`migrations/`). |

## Requisitos

- Node.js 24 y pnpm 10 (`corepack enable` activa la versión del proyecto).
- Un proyecto de [Supabase](https://supabase.com) (PostgreSQL). Recomendado en la región `eu-west-1`, la misma que la API.
- Una clave de la API de [OpenAI](https://platform.openai.com) con saldo.
- Una cuenta de [Expo](https://expo.dev) y `eas-cli` 27.7.2 o superior (`npm i -g eas-cli`).
- Para desplegar: una cuenta de AWS.
- Para el zip de la Lambda: Windows, porque `apps/api/build.mjs` comprime con PowerShell.

## Variables de entorno

Los valores reales nunca se suben al repositorio.

**API** — archivo `apps/api/.env` (las migraciones de `packages/db` leen este mismo archivo):

| Variable | Para qué sirve |
| --- | --- |
| `DATABASE_URL` | Cadena de conexión de Supabase. Usar el *Transaction pooler* (puerto 6543). |
| `BETTER_AUTH_SECRET` | Secreto con el que Better Auth firma las sesiones. Una cadena aleatoria larga. |
| `BETTER_AUTH_URL` | URL pública de la API (en local, `http://<IP-del-PC>:<puerto>`; en producción, la de API Gateway). |
| `OPENAI_API_KEY` | Clave de la API de OpenAI. |
| `OPENAI_MODEL` | Modelo de OpenAI que se usa para el ticket, la voz y los emojis. |

**App** — archivo `apps/mobile/.env` para desarrollo:

| Variable | Para qué sirve |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | URL de la API a la que llama la app. En el APK se fija en el perfil `preview` de `apps/mobile/eas.json`. |

## Arrancar en local

```sh
pnpm install

# 1. Crear las tablas en la base de datos (aplica todas las migraciones)
pnpm --filter @oikura/db db:migrate

# 2. Levantar la API
pnpm --filter @oikura/api-server dev

# 3. Levantar la app (en otra terminal)
cd apps/mobile
npx expo start --dev-client
```

La app usa librerías nativas (reconocimiento de voz, cámara, notificaciones y almacenamiento seguro), así que **no funciona con Expo Go**: hace falta una *development build* instalada en el móvil.

```sh
cd apps/mobile
eas build -p android --profile development
```

El móvil y el PC tienen que estar en la misma red, y `EXPO_PUBLIC_API_URL` debe apuntar a la IP del PC, no a `localhost`.

Otros comandos útiles:

```sh
pnpm check-types                         # comprueba los tipos de todo el monorepo
pnpm --filter @oikura/db db:generate     # genera una migración nueva tras cambiar el esquema
pnpm --filter @oikura/db db:studio       # explorar la base de datos en el navegador
```

### Datos de prueba

Tras crear un usuario y un hogar desde la app, este script crea una cesta «Mercadona» con algunos productos y alias de ticket de ejemplo. Se puede repetir sin duplicar nada.

```sh
pnpm --filter @oikura/api-server seed
```

## Desplegar la API en AWS

1. Generar el paquete: `pnpm --filter @oikura/api-server build` crea `apps/api/dist/lambda.zip`.
2. Función Lambda: runtime Node.js 24.x, manejador `lambda.handler`, 512 MB de memoria y 30 s de tiempo máximo. Subir el zip y configurar las cinco variables de la API.
3. API Gateway de tipo **HTTP API** con la ruta `ANY /{proxy+}` integrada con la Lambda (formato de payload 2.0).
4. Comprobar: `GET <url-api>/health` debe responder, y `GET <url-api>/auth/get-session` debe devolver `null` sin sesión.

La base de datos debe estar en la misma región que la Lambda; si no, cada consulta añade mucha latencia.

## Generar e instalar el APK

```sh
cd apps/mobile
eas build -p android --profile preview
```

EAS compila en la nube y devuelve un enlace para descargar el APK. Para instalarlo, abrir el enlace en el móvil Android (7.0 o superior) y permitir la instalación de apps de origen desconocido. El APK usa la URL de la API del perfil `preview` de `eas.json`.

> El APK y la development build comparten el identificador `com.oikura.app`, así que instalar uno sustituye al otro.

## Probar la app

Para la evaluación se entrega el APK y una cuenta de prueba con datos de ejemplo; las credenciales se facilitan junto a la entrega, no en este repositorio. También se puede crear una cuenta nueva desde la propia app.

## Notas

- Los proyectos gratuitos de Supabase se pausan tras unos 7 días sin actividad; si la app no carga, hay que reactivarlo desde el panel de Supabase.
- Las fotos de los tickets no se guardan: se envían a la API, se leen con IA y se descartan.
- Las notificaciones son locales: el aviso diario de caducidades se activa desde Ajustes de la app.
