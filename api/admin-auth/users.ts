import { AuthClient } from '@supabase/supabase-js'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { json } from 'node:stream/consumers'

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const authMessages: Record<string, string> = {
  weak_password: 'La contraseña no cumple los requisitos de seguridad.',
  same_password: 'La contraseña nueva debe ser distinta de la actual.',
  user_not_found: 'No se encontró el usuario.',
  email_exists: 'Ya existe un usuario con ese email.',
  user_already_exists: 'El usuario ya existe.',
}

type UserInput = {
  password?: string
  email?: string
  user_metadata?: { username?: string, role_id?: number }
}

// Vercel parses JSON into req.body. Vite passes the original Node request stream.
export function createAdminHandler(env: NodeJS.ProcessEnv) {
  return async (req: IncomingMessage & { body?: UserInput }, res: ServerResponse) => {
    const reply = (status: number, message?: string) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(message ? { message } : { ok: true }))
    }

    const { method } = req
    if (method !== 'POST' && method !== 'PUT' && method !== 'DELETE') {
      return reply(405, 'Método no permitido.')
    }
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1]
    if (!token) return reply(401, 'Volvé a iniciar sesión.')

    const url = env.VITE_SUPABASE_URL?.replace(/\/$/, '')
    const key = env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) return reply(500, 'Falta configurar Supabase en el servidor.')

    const id = new URL(req.url || '/', 'http://localhost').searchParams.get('id')?.toLowerCase() ?? ''
    if (method !== 'POST' && !uuid.test(id)) {
      return reply(400, 'Identificador de usuario inválido.')
    }

    try {
      const headers: Record<string, string> = { apikey: key }
      // Only legacy service_role JWTs need a separate bearer header.
      if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`
      const auth = new AuthClient({
        url: `${url}/auth/v1`, headers,
        persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
      })
      const { data: { user }, error } = await auth.getUser(token)
      if (error || !user?.id) {
        if (error && (!error.status || error.status >= 500)) {
          return reply(502, 'No se pudo verificar la sesión con Supabase.')
        }
        return reply(401, 'La sesión no es válida. Volvé a iniciar sesión.')
      }

      async function getProfile(userId: string) {
        const response = await fetch(
          `${url}/rest/v1/profiles?select=active,protected,roles(nombre)&id=eq.${encodeURIComponent(userId)}`,
          { headers },
        )
        if (!response.ok) throw new Error('No se pudo consultar el perfil.')
        const profiles = await response.json()
        if (!Array.isArray(profiles)) throw new Error('Respuesta de perfiles inválida.')
        return profiles[0]
      }

      const caller = await getProfile(user.id)
      if (caller?.active !== true || caller.roles?.nombre !== 'administrador') {
        return reply(403, 'Solo un administrador activo puede gestionar usuarios.')
      }

      let result
      if (method === 'DELETE') {
        if (id === user.id || (await getProfile(id))?.protected !== false) {
          return reply(403, 'No se puede eliminar este usuario.')
        }
        result = await auth.admin.deleteUser(id)
      } else {
        let body: UserInput
        try {
          body = req.body ?? await json(req) as UserInput
        } catch {
          return reply(400, 'Datos de usuario inválidos.')
        }
        const password = body?.password
        if (typeof password !== 'string' || password.length < 6) {
          return reply(400, 'La contraseña debe tener al menos 6 caracteres.')
        }
        if (method === 'PUT') {
          result = await auth.admin.updateUserById(id, { password })
        } else {
          const { username, role_id } = body.user_metadata ?? {}
          if (typeof body.email !== 'string' || typeof username !== 'string' ||
              !role_id || ![1, 2, 3].includes(role_id)) {
            return reply(400, 'Completá el email, el nombre de usuario y el rol.')
          }
          result = await auth.admin.createUser({
            email: body.email, password, email_confirm: true, user_metadata: { username, role_id },
          })
        }
      }
      if (result.error) {
        const { status, code } = result.error
        const message = code && authMessages[code]
        return reply(status || 502, message || 'Supabase no pudo completar la operación.')
      }
      if (method !== 'DELETE' && (!result.data.user?.id || (method === 'PUT' && result.data.user.id !== id))) {
        return reply(502, 'Supabase no confirmó el cambio solicitado.')
      }
      return reply(200)
    } catch {
      return reply(502, 'No se pudo completar la operación con Supabase. Volvé a intentarlo.')
    }
  }
}

export default createAdminHandler(process.env)
