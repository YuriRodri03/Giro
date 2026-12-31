import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { app, formatarDataISOBr, sanitizarVersaoTermos } from '../../../server.js';

let server;
let baseUrl;

beforeAll(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe('server.js segurança e rotas', () => {
  it('responde 200 em /api/health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.data).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('bloqueia /api/auth/status sem token Bearer com 401', async () => {
    const res = await fetch(`${baseUrl}/api/auth/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'atacante@exemplo.com' }),
    });
    expect(res.status).toBe(401);
  });

  it('bloqueia todas as rotas /api/admin/* sem token Bearer com 401', async () => {
    const getRes = await fetch(`${baseUrl}/api/admin/usuarios`);
    expect(getRes.status).toBe(401);

    const postRes = await fetch(`${baseUrl}/api/admin/atualizar-cliente`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', novoStatus: 'ativo' }),
    });
    expect(postRes.status).toBe(401);

    const delRes = await fetch(`${baseUrl}/api/admin/excluir-cliente`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com' }),
    });
    expect(delRes.status).toBe(401);
  });

  it('formata data ISO respeitando o fuso de Brasília', () => {
    // 2026-08-15T01:30:00Z corresponde a 2026-08-14 22:30 em São Paulo (UTC-3)
    const dataUtc = new Date('2026-08-15T01:30:00.000Z');
    expect(formatarDataISOBr(dataUtc)).toBe('2026-08-14');
  });

  it('sanitiza corretamente a versão de aceite dos termos', () => {
    expect(sanitizarVersaoTermos('2026-12-31')).toBe('2026-12-31');
    expect(sanitizarVersaoTermos(' v1.2 ')).toBe('v1.2');
    expect(sanitizarVersaoTermos('')).toBeNull();
    expect(sanitizarVersaoTermos('DROP TABLE assinaturas;')).toBeNull();
    expect(sanitizarVersaoTermos('a'.repeat(40))).toBeNull();
    expect(sanitizarVersaoTermos(null)).toBeNull();
  });
});
