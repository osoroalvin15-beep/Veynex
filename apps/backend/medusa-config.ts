import { loadEnv, defineConfig, MedusaError } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

const isProduction = process.env.NODE_ENV === "production"

// On Render the public URL of the service is injected as RENDER_EXTERNAL_URL.
// The admin is served by this same server, so it doubles as the admin origin.
const backendUrl = process.env.MEDUSA_BACKEND_URL || process.env.RENDER_EXTERNAL_URL

const storeCors = process.env.STORE_CORS || backendUrl || "http://localhost:8000"
const adminCors = process.env.ADMIN_CORS || backendUrl || "http://localhost:9000"
const authCors =
  process.env.AUTH_CORS || Array.from(new Set([storeCors, adminCors])).join(",")

const jwtSecret = process.env.JWT_SECRET
const cookieSecret = process.env.COOKIE_SECRET

if (isProduction) {
  for (const [name, value] of [
    ["JWT_SECRET", jwtSecret],
    ["COOKIE_SECRET", cookieSecret],
  ]) {
    if (!value || value === "supersecret") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `${name} must be set to a strong random value in production`
      )
    }
  }
}

// Redis-backed infrastructure modules. They are only registered when REDIS_URL
// is set, so local development works without a Redis instance.
const redisUrl = process.env.REDIS_URL

const redisModules = redisUrl
  ? [
      {
        resolve: "@medusajs/medusa/caching",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/caching-redis",
              id: "caching-redis",
              is_default: true,
              options: { redisUrl },
            },
          ],
        },
      },
      {
        resolve: "@medusajs/medusa/event-bus-redis",
        options: { redisUrl },
      },
      {
        resolve: "@medusajs/medusa/workflow-engine-redis",
        options: { redis: { redisUrl } },
      },
      {
        resolve: "@medusajs/medusa/locking",
        options: {
          providers: [
            {
              resolve: "@medusajs/medusa/locking-redis",
              id: "locking-redis",
              is_default: true,
              options: { redisUrl },
            },
          ],
        },
      },
    ]
  : []

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl,
    workerMode: (process.env.MEDUSA_WORKER_MODE || "shared") as
      | "shared"
      | "worker"
      | "server",
    http: {
      storeCors,
      adminCors,
      authCors,
      jwtSecret,
      cookieSecret,
    },
  },
  admin: {
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
  },
  modules: redisModules,
})
