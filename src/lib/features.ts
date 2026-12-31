/** Parts of the app that need a key of their own, see docs/self-hosting.md. Without it, they are not shown. */
export const hasFuelPrices = import.meta.env.HAS_FUEL_PRICES
export const hasPush = Boolean(import.meta.env.VITE_VAPID_PUBLIC_KEY)
