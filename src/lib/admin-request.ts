/** What needs the secret key: accounts, and the files of a deleted household. Handled by api/admin.ts. */
export type AdminRequest =
  | {
      type: 'create-user'
      email: string
      password: string
      /** First name. */
      name: string
      lastName: string
      householdId: string | null
    }
  | {
      type: 'update-user'
      id: string
      locked?: boolean
      password?: string
      /** Both names at once. */
      names?: { name: string; last_name: string }
    }
  | { type: 'delete-user'; id: string }
  | { type: 'delete-household'; id: string; name: string }
