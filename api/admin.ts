import { createClient } from '@supabase/supabase-js'
import type { AdminRequest } from '../src/lib/admin-request.js'
import type { Database } from '../src/lib/database.types.js'

const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY } = process.env

/** About 100 years, there is no "forever". */
const LOCKED = '876000h'

const fail = (status: number, error: string) => Response.json({ error }, { status })

export async function POST(request: Request): Promise<Response> {
  const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!token) return fail(401, 'unauthorized')
  if (!VITE_SUPABASE_URL || !VITE_SUPABASE_PUBLISHABLE_KEY || !SUPABASE_SECRET_KEY) {
    return fail(500, 'missing_keys')
  }
  const auth = { persistSession: false, autoRefreshToken: false }
  // Acts as the user who is asking, so the database decides whether that is an admin.
  const caller = createClient<Database>(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth,
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: users, error: denied } = await caller.rpc('admin_users')
  if (denied) return fail(403, 'forbidden')

  // Can do anything. Must not be used before the check above.
  const server = createClient<Database>(VITE_SUPABASE_URL, SUPABASE_SECRET_KEY, { auth })
  const isAdmin = (id: string) => users.some((user) => user.id === id && user.is_admin)

  try {
    const body = (await request.json()) as AdminRequest
    switch (body.type) {
      case 'create-user': {
        const { data, error } = await server.auth.admin.createUser({
          email: body.email,
          password: body.password,
          // There is no mail to confirm it.
          email_confirm: true,
          user_metadata: { name: body.name, last_name: body.lastName },
        })
        if (error) throw error
        if (body.householdId) {
          await caller
            .rpc('admin_assign_user', { p_user_id: data.user.id, p_household_id: body.householdId })
            .throwOnError()
        }
        break
      }
      case 'update-user': {
        const { id, locked, password, names } = body
        if (locked && isAdmin(id)) return fail(400, 'is_admin')
        const { error } = await server.auth.admin.updateUserById(id, {
          ...(password !== undefined && { password }),
          // Added to the rest of the metadata, like the photo.
          ...(names && { user_metadata: { name: names.name, last_name: names.last_name } }),
          ...(locked !== undefined && { ban_duration: locked ? LOCKED : 'none' }),
        })
        if (error) throw error
        // Devices sign up for notifications again when the app is opened after unlocking.
        if (locked) {
          await server.from('push_subscriptions').delete().eq('user_id', id).throwOnError()
        }
        break
      }
      case 'delete-user': {
        if (isAdmin(body.id)) return fail(400, 'is_admin')
        const { error } = await server.auth.admin.deleteUser(body.id)
        if (error) throw error
        break
      }
      case 'delete-household': {
        const { data: images } = await caller
          .rpc('admin_delete_household', { p_id: body.id, p_name: body.name })
          .throwOnError()
        // Best effort: files that are left behind take up space but nobody can see them.
        for (let start = 0; start < images.length; start += 1000) {
          const { error } = await server.storage
            .from('recipe-images')
            .remove(images.slice(start, start + 1000))
          if (error) console.error('Pictures could not be deleted', error)
        }
        break
      }
      default:
        return fail(400, 'unknown_type')
    }
    return Response.json({})
  } catch (error) {
    console.error('Admin request failed', error)
    const code = (error as { code?: unknown }).code
    return fail(400, typeof code === 'string' ? code : 'unknown')
  }
}
