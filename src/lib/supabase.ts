import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Supabase URL or Anon Key not found. Running in demo mode with mock data.'
  )
}

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
)

async function requestAdmin(method: 'POST' | 'PUT' | 'DELETE', uid?: string, body?: object) {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error || !session) throw new Error('Volvé a iniciar sesión para gestionar usuarios.')

  const query = uid ? `?id=${encodeURIComponent(uid)}` : ''
  let response: Response
  try {
    response = await fetch(`/api/admin-auth/users${query}`, {
      method,
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })
  } catch {
    throw new Error('No se pudo conectar con el servicio de usuarios.')
  }

  const result = await response.json().catch(() => null)
  if (!response.ok || result?.ok !== true) {
    throw new Error(result?.message || 'El servicio de usuarios no confirmó la operación. Revisá la configuración del servidor.')
  }
}

export const adminAuthApi = {
  createUser: (data: { email: string, password: string, user_metadata: { username: string, role_id: number } }) =>
    requestAdmin('POST', undefined, data),
  updateUserById: (uid: string, data: { password: string }) => requestAdmin('PUT', uid, data),
  deleteUserById: (uid: string) => requestAdmin('DELETE', uid),
}

/** Whether Supabase is properly configured */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)
