import type { Database } from '@/lib/database.types'

type Tables = Database['public']['Tables']

/** A row as the app sees it. The database fills in the household and only returns the own one. */
export type Row<Table extends keyof Tables> = Omit<Tables[Table]['Row'], 'household_id'>
