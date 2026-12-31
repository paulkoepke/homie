interface ImportMetaEnv {
  /** From package.json, set in vite.config.ts. */
  readonly APP_VERSION: string
  /** Whether there is a key for Tankerkönig, set in vite.config.ts. The key itself stays on the server. */
  readonly HAS_FUEL_PRICES: boolean
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string
  readonly VITE_VAPID_PUBLIC_KEY?: string
}
