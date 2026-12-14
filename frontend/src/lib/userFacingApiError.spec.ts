import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import {
  IMPORT_COMMIT_USER_ERROR,
  isTechnicalValidationMessage,
  toUserFacingImportError,
} from './userFacingApiError';

describe('userFacingApiError', () => {
  it('detects class-validator messages shown during import commit', () => {
    expect(
      isTechnicalValidationMessage(
        'rows.0.accidentTime must be shorter than or equal to 50 characters, rows.1.accidentTime must be shorter than or equal to 50 characters',
      ),
    ).toBe(true);
  });

  it('keeps Portuguese backend messages for the user', () => {
    expect(isTechnicalValidationMessage('Credenciais inválidas')).toBe(false);
    expect(
      toUserFacingImportError(
        new ApiError('Selecione ao menos um registro para importar', 400),
        IMPORT_COMMIT_USER_ERROR,
      ),
    ).toBe('Selecione ao menos um registro para importar');
  });

  it('replaces technical validation text with a human import message', () => {
    expect(
      toUserFacingImportError(
        new ApiError(
          'rows.0.accidentTime must be shorter than or equal to 50 characters',
          400,
        ),
        IMPORT_COMMIT_USER_ERROR,
      ),
    ).toBe(IMPORT_COMMIT_USER_ERROR);
  });

  it('keeps the network error already written for end users', () => {
    const network = new ApiError(
      'Não foi possível conectar ao servidor. Verifique se a API está no ar e tente novamente.',
      0,
    );
    expect(toUserFacingImportError(network, IMPORT_COMMIT_USER_ERROR)).toBe(
      network.message,
    );
  });
});
