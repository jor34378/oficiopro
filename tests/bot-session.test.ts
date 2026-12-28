import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createTestApp } from './helpers/testApp';
import { ENV } from '../server/config/env';
import * as supabaseDb from '../server/db/supabase';

describe('POST /api/internal/bot/session', () => {
  const app = createTestApp();
  const originalSecret = ENV.BOT_INTERNAL_SECRET;

  beforeEach(() => {
    vi.restoreAllMocks();
    ENV.BOT_INTERNAL_SECRET = 'super-secret-bot-key-123';
  });

  afterEach(() => {
    ENV.BOT_INTERNAL_SECRET = originalSecret;
  });

  it('debe responder 401 sin header x-bot-secret', async () => {
    const res = await request(app)
      .post('/api/internal/bot/session')
      .send({ email: 'dueno@oficiopro.com' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Unauthorized bot request' });
  });

  it('debe responder 401 si x-bot-secret no coincide o BOT_INTERNAL_SECRET está vacío', async () => {
    const resWrong = await request(app)
      .post('/api/internal/bot/session')
      .set('x-bot-secret', 'wrong-secret')
      .send({ email: 'dueno@oficiopro.com' });

    expect(resWrong.status).toBe(401);
    expect(resWrong.body).toEqual({ error: 'Unauthorized bot request' });

    ENV.BOT_INTERNAL_SECRET = '';
    const resUnset = await request(app)
      .post('/api/internal/bot/session')
      .set('x-bot-secret', '')
      .send({ email: 'dueno@oficiopro.com' });

    expect(resUnset.status).toBe(401);
    expect(resUnset.body).toEqual({ error: 'Unauthorized bot request' });
  });

  it('debe responder 400 si falta email', async () => {
    const res = await request(app)
      .post('/api/internal/bot/session')
      .set('x-bot-secret', ENV.BOT_INTERNAL_SECRET)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Falta email' });
  });

  it('debe responder 500 si Supabase no está configurado', async () => {
    vi.spyOn(supabaseDb, 'createSupabaseAdminClient').mockReturnValue(null);
    vi.spyOn(supabaseDb, 'createSupabaseAnonClient').mockReturnValue(null);

    const res = await request(app)
      .post('/api/internal/bot/session')
      .set('x-bot-secret', ENV.BOT_INTERNAL_SECRET)
      .send({ email: 'dueno@oficiopro.com' });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Supabase no configurado' });
  });

  it('debe responder 404 si generateLink falla o no devuelve hashed_token', async () => {
    const adminMock = {
      auth: {
        admin: {
          generateLink: vi.fn().mockResolvedValue({
            data: { properties: {} },
            error: { message: 'User not found' },
          }),
        },
      },
    } as any;
    const anonMock = { auth: { verifyOtp: vi.fn() } } as any;

    vi.spyOn(supabaseDb, 'createSupabaseAdminClient').mockReturnValue(adminMock);
    vi.spyOn(supabaseDb, 'createSupabaseAnonClient').mockReturnValue(anonMock);

    const res = await request(app)
      .post('/api/internal/bot/session')
      .set('x-bot-secret', ENV.BOT_INTERNAL_SECRET)
      .send({ email: 'inexistente@oficiopro.com' });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'No se pudo generar sesión para ese usuario.' });
  });

  it('debe emitir { token, expires_in } sin cookies ni refresh_token cuando todo es válido', async () => {
    const generateLink = vi.fn().mockResolvedValue({
      data: { properties: { hashed_token: 'hashed-magic-token-xyz' } },
      error: null,
    });
    const verifyOtp = vi.fn().mockResolvedValue({
      data: {
        session: {
          access_token: 'fresh-supabase-jwt',
          refresh_token: 'should-never-be-returned',
          expires_in: 3600,
        },
      },
      error: null,
    });

    vi.spyOn(supabaseDb, 'createSupabaseAdminClient').mockReturnValue({
      auth: { admin: { generateLink } },
    } as any);
    vi.spyOn(supabaseDb, 'createSupabaseAnonClient').mockReturnValue({
      auth: { verifyOtp },
    } as any);

    const res = await request(app)
      .post('/api/internal/bot/session')
      .set('x-bot-secret', ENV.BOT_INTERNAL_SECRET)
      .send({ email: '  Dueno@OficioPro.COM  ' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      token: 'fresh-supabase-jwt',
      expires_in: 3600,
    });
    expect(res.body).not.toHaveProperty('refresh_token');
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(res.headers['cache-control']).toBe('private, no-store');
    expect(generateLink).toHaveBeenCalledWith({
      type: 'magiclink',
      email: 'dueno@oficiopro.com',
    });
    expect(verifyOtp).toHaveBeenCalledWith({
      type: 'magiclink',
      token_hash: 'hashed-magic-token-xyz',
    });
  });

  it('debe responder 500 si verifyOtp no devuelve access_token', async () => {
    vi.spyOn(supabaseDb, 'createSupabaseAdminClient').mockReturnValue({
      auth: {
        admin: {
          generateLink: vi.fn().mockResolvedValue({
            data: { properties: { hashed_token: 'hashed-token' } },
            error: null,
          }),
        },
      },
    } as any);
    vi.spyOn(supabaseDb, 'createSupabaseAnonClient').mockReturnValue({
      auth: {
        verifyOtp: vi.fn().mockResolvedValue({
          data: { session: null },
          error: { message: 'OTP expired' },
        }),
      },
    } as any);

    const res = await request(app)
      .post('/api/internal/bot/session')
      .set('x-bot-secret', ENV.BOT_INTERNAL_SECRET)
      .send({ email: 'dueno@oficiopro.com' });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'No se pudo emitir access_token.' });
  });
});
