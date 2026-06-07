import 'dotenv/config'
import {app} from "./app"
import { serve } from "@hono/node-server"

serve({
  fetch: app.fetch,
  port: 3000,
})

console.log('Server running on http://localhost:3000')