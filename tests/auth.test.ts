import { expect, test } from 'bun:test'
import { Hono } from 'hono'
import {
  appOrigin,
  authMode,
  currentUser,
  getAuth,
  requireUser,
} from '../src/worker/auth'
import type { AppContext, Env } from '../src/worker/env'

const request = new Request('http://localhost:5173/')

test('an unconfigured loopback preview gets a development user and other origins get a guest', async () => {
  expect(authMode({}, request)).toBe('development')
  expect(await currentUser({}, request)).toMatchObject({ sub: 'dev-user' })
  const deployed = new Request('https://app.example.test/')
  expect(authMode({}, deployed)).toBe('guest')
  expect(await currentUser({}, deployed)).toMatchObject({ sub: 'guest' })
  // Half-configured (no client, or no canonical origin) cannot sign anyone in,
  // so it falls back to the guest instead of locking the app.
  for (const env of [
    { APP_ORIGIN: 'https://app.example.test' },
    { FREEBUFF_CLIENT_ID: 'test-client' },
  ]) {
    expect(authMode(env, request)).toBe('guest')
    expect(await currentUser(env, request)).toMatchObject({ sub: 'guest' })
    expect(getAuth(env)).toBeNull()
  }
})

test('configured auth uses the canonical origin, requires sign-in and reuses its SDK instance', async () => {
  const env = {
    FREEBUFF_CLIENT_ID: 'test-client',
    APP_ORIGIN: 'https://app.example.test',
  }
  expect(authMode(env, new Request('https://other.example/'))).toBe('freebuff')
  expect(appOrigin(env, new Request('https://other.example/'))).toBe(
    'https://app.example.test',
  )
  expect(await currentUser(env, new Request('https://app.example.test/'))).toBeNull()
  expect(getAuth(env)).toBe(getAuth(env))
  // Without a canonical origin, mutations are still checked against the host
  // they arrived on, which is the origin the browser must have used.
  expect(appOrigin({}, new Request('https://other.example/'))).toBe(
    'https://other.example',
  )
})

test('private routes open for guests but refuse foreign origins, and require sign-in when configured', async () => {
  const app = new Hono<AppContext>()
  app.use('*', requireUser)
  app.all('*', (c) => c.json({ user: c.get('user').sub }))

  const guest = await app.request('https://app.example.test/private', {}, {} as Env)
  expect(guest.status).toBe(200)
  expect(await guest.json()).toEqual({ user: 'guest' })
  expect(guest.headers.get('Cache-Control')).toBe('private, no-store')

  for (const origin of ['https://foreign.example', '']) {
    const response = await app.request(
      'http://localhost:5173/private',
      { method: 'POST', headers: { Origin: origin } },
      {} as Env,
    )
    expect(response.status).toBe(403)
  }
  const own = await app.request(
    'http://localhost:5173/private',
    { method: 'POST', headers: { Origin: 'http://localhost:5173' } },
    {} as Env,
  )
  expect(own.status).toBe(200)

  const configured = await app.request(
    'https://app.example.test/private',
    {},
    { FREEBUFF_CLIENT_ID: 'test-client', APP_ORIGIN: 'https://app.example.test' } as Env,
  )
  expect(configured.status).toBe(401)
  expect(configured.headers.get('Cache-Control')).toBe('private, no-store')
})
