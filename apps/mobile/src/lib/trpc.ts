import { createTRPCClient, httpBatchLink, loggerLink } from '@trpc/client';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import type { AppRouter } from '@oikura/api-server/trpc';
import { authClient } from './auth-client';
import { queryClient } from './query-client';

// Log en la terminal de Metro de cada petición a la API: cuándo sale y cuánto tarda en volver.
// Solo en desarrollo: en el APK no se escribe nada.
const LOG_REQUESTS = __DEV__;

export const trpcClient = createTRPCClient<AppRouter>({
  links: [
    loggerLink({
      enabled: () => LOG_REQUESTS,
      logger: (op) => {
        if (op.direction === 'up') {
          console.log(`[api] → ${op.type} ${op.path}`);
          return;
        }
        const ms = Math.round(op.elapsedMs);
        const outcome = op.result instanceof Error ? `ERROR ${op.result.message}` : 'ok';
        console.log(`[api] ← ${op.path} ${ms}ms ${outcome}`);
      },
    }),
    httpBatchLink({
      url: `${process.env.EXPO_PUBLIC_API_URL}/trpc`,
      fetch: (url, options) => fetch(url, { ...options, credentials: 'omit' }),
      headers: () => {
        const cookie = authClient.getCookie();
        return cookie ? { Cookie: cookie } : {};
      },
    }),
  ],
});

export const trpc = createTRPCOptionsProxy<AppRouter>({
  client: trpcClient,
  queryClient,
});
