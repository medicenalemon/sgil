import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { runnerImport } from 'vite'

const callerId = '11111111-1111-4111-8111-111111111111'
const id = '22222222-2222-4222-8222-222222222222'
const admin = { active: true, roles: { nombre: 'administrador' } }
let handler

before(async () => {
  const { module: { createAdminHandler } } = await runnerImport('./api/admin-auth/users.ts')
  handler = createAdminHandler({
    VITE_SUPABASE_URL: 'https://test.invalid',
    SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_test',
  })
})

function mockSupabase(t, profile = admin, result = Response.json({ id }), target = { protected: false }) {
  return t.mock.method(globalThis, 'fetch', async url => {
    const { pathname, searchParams } = new URL(url)
    if (pathname === '/auth/v1/user') return Response.json({ id: callerId })
    if (pathname === '/rest/v1/profiles') {
      if (searchParams.get('id') === 'eq.' + callerId) return Response.json([profile])
      if (searchParams.get('id') === 'eq.' + id) return Response.json([target])
    }
    if (pathname === '/auth/v1/admin/users/' + id || pathname === '/auth/v1/admin/users') return result
    throw new Error('Solicitud inesperada')
  }).mock
}

async function request(overrides = {}) {
  const response = {}
  await handler({
    method: 'PUT',
    url: '/api/admin-auth/users?id=' + id,
    headers: { authorization: 'Bearer test-session' },
    body: { password: 'test-password', email: 'ignorar@example.com' },
    ...overrides,
  }, {
    writeHead(status) { response.status = status },
    end(body) { response.body = JSON.parse(body) },
  })
  return response
}

test('valida la sesión y solo actualiza la contraseña del usuario seleccionado', async t => {
  const requests = mockSupabase(t)
  assert.deepEqual(await request(), { status: 200, body: { ok: true } })
  assert.equal(requests.calls[0].arguments[1].headers.Authorization, 'Bearer test-session')
  const [url, options] = requests.calls.at(-1).arguments
  assert.equal(url, 'https://test.invalid/auth/v1/admin/users/' + id)
  assert.equal(options.method, 'PUT')
  assert.equal(options.headers.apikey, 'sb_secret_test')
  assert.deepEqual(JSON.parse(options.body), { password: 'test-password' })
})

test('rechaza solicitudes sin sesión y con un identificador inválido', async t => {
  const requests = mockSupabase(t)
  assert.equal((await request({ headers: {} })).status, 401)
  assert.equal((await request({ url: '/api/admin-auth/users?id=otro' })).status, 400)
  assert.equal(requests.callCount(), 0)
})

for (const profile of [{ ...admin, active: false }, { active: true, roles: { nombre: 'vendedor' } }]) {
  test(`impide el cambio si el perfil es ${profile.active ? 'vendedor' : 'inactivo'}`, async t => {
    const requests = mockSupabase(t, profile)
    assert.equal((await request()).status, 403)
    assert.equal(requests.callCount(), 2)
  })
}

test('rechaza contraseñas cortas antes de solicitar el cambio', async t => {
  const requests = mockSupabase(t)
  assert.equal((await request({ body: { password: 'abc' } })).status, 400)
  assert.equal(requests.callCount(), 2)
})

test('un error en texto plano no muestra el error de análisis de JSON', async t => {
  mockSupabase(t, admin, new Response('The page could not be found', { status: 404 }))
  const { status, body } = await request()
  assert.ok(status >= 400)
  assert.match(body.message, /Supabase/)
  assert.doesNotMatch(body.message, /Unexpected token|The page|JSON/)
})

test('no confirma el cambio si Supabase responde con otro usuario', async t => {
  mockSupabase(t, admin, Response.json({ id: callerId }))
  assert.equal((await request()).status, 502)
})

test('mantiene el alta de usuarios en la misma ruta', async t => {
  const requests = mockSupabase(t)
  const body = {
    email: 'prueba@example.com', password: 'test-password',
    user_metadata: { username: 'prueba', role_id: 3 },
  }
  const { status } = await request({ method: 'POST', url: '/api/admin-auth/users', body })
  assert.equal(status, 200)
  const [url, options] = requests.calls.at(-1).arguments
  assert.equal(url, 'https://test.invalid/auth/v1/admin/users')
  assert.deepEqual(JSON.parse(options.body), { ...body, email_confirm: true })
})

test('permite eliminar un usuario sin protección', async t => {
  const requests = mockSupabase(t)
  assert.equal((await request({ method: 'DELETE' })).status, 200)
  assert.equal(requests.calls.at(-1).arguments[1].method, 'DELETE')
})

test('no elimina cuentas protegidas ni la del propio administrador', async t => {
  const requests = mockSupabase(t, admin, undefined, { protected: true })
  assert.equal((await request({ method: 'DELETE' })).status, 403)
  assert.equal((await request({ method: 'DELETE', url: '/api/admin-auth/users?id=' + callerId })).status, 403)
  assert.ok(requests.calls.every(call => !call.arguments[0].includes('/admin/users')))
})
