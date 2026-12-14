/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from './api';

describe('api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('translates network failures to a Portuguese ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    );

    await expect(api('/auth/login', { method: 'POST', body: '{}' })).rejects.toEqual(
      expect.objectContaining({
        name: 'Error',
        message:
          'Não foi possível conectar ao servidor. Verifique se a API está no ar e tente novamente.',
        status: 0,
      }),
    );
    await expect(
      api('/auth/login', { method: 'POST', body: '{}' }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('keeps HTTP API error messages from the backend', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Credenciais inválidas' }),
      }),
    );

    await expect(
      api('/auth/login', { method: 'POST', body: '{}' }),
    ).rejects.toMatchObject({
      message: 'Credenciais inválidas',
      status: 401,
    });
    expect(errorSpy).toHaveBeenCalledWith(
      '[SOST] Falha na API',
      expect.objectContaining({
        path: '/auth/login',
        status: 401,
        details: 'Credenciais inválidas',
      }),
    );
  });

  it('does not force JSON Content-Type when body is FormData', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const body = new FormData();
    body.append('file', new Blob(['x']), 'planilha.xlsx');
    await api('/accidents/import/preview', { method: 'POST', body });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBeNull();
  });
});
