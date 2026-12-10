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
  });
});
