import { describe, expect, it } from 'vitest';
import { ROLE_LABELS, UserRole } from '@sost/shared';
import {
  formatActivityDetailsSummary,
  getActivityDetailEntries,
} from './formatActivityDetails';

describe('getActivityDetailEntries', () => {
  it('translates login details into a Portuguese profile label', () => {
    expect(getActivityDetailEntries({ role: UserRole.Admin })).toEqual([
      {
        key: 'role',
        label: 'Perfil',
        value: ROLE_LABELS[UserRole.Admin],
      },
    ]);
  });

  it('covers accident, import, role, email, user and editor-request payloads', () => {
    expect(
      getActivityDetailEntries({
        catNumber: 'CAT-12',
        victimName: 'Ana Souza',
      }),
    ).toEqual([
      { key: 'catNumber', label: 'Nº da CAT', value: 'CAT-12' },
      { key: 'victimName', label: 'Vítima', value: 'Ana Souza' },
    ]);

    expect(
      getActivityDetailEntries({
        inserted: 4,
        skippedDuplicate: 1,
        failed: 0,
        requested: 5,
      }),
    ).toEqual([
      { key: 'inserted', label: 'Inseridos', value: '4' },
      { key: 'skippedDuplicate', label: 'Duplicatas ignoradas', value: '1' },
      { key: 'failed', label: 'Falhas', value: '0' },
      { key: 'requested', label: 'Enviados', value: '5' },
    ]);

    expect(
      getActivityDetailEntries({
        previousRole: UserRole.Viewer,
        newRole: UserRole.Editor,
        targetUsername: 'editor_sost',
      }),
    ).toEqual([
      {
        key: 'previousRole',
        label: 'Perfil anterior',
        value: ROLE_LABELS[UserRole.Viewer],
      },
      {
        key: 'newRole',
        label: 'Novo perfil',
        value: ROLE_LABELS[UserRole.Editor],
      },
      { key: 'targetUsername', label: 'Usuário', value: 'editor_sost' },
    ]);

    expect(
      getActivityDetailEntries({
        targetUsername: 'user_44',
        hadEmail: false,
      }),
    ).toEqual([
      { key: 'targetUsername', label: 'Usuário', value: 'user_44' },
      { key: 'hadEmail', label: 'Já tinha e-mail', value: 'não' },
    ]);

    expect(
      getActivityDetailEntries({
        targetUsername: 'user_44',
        targetRole: UserRole.Viewer,
        targetName: 'Tânia Mariane Ana Rodrigues',
      }),
    ).toEqual([
      { key: 'targetUsername', label: 'Usuário', value: 'user_44' },
      {
        key: 'targetRole',
        label: 'Perfil',
        value: ROLE_LABELS[UserRole.Viewer],
      },
      {
        key: 'targetName',
        label: 'Nome',
        value: 'Tânia Mariane Ana Rodrigues',
      },
    ]);

    expect(
      getActivityDetailEntries({
        message: 'Preciso editar registros',
        name: 'João',
      }),
    ).toEqual([
      { key: 'message', label: 'Mensagem', value: 'Preciso editar registros' },
      { key: 'name', label: 'Nome', value: 'João' },
    ]);
  });

  it('omits empty values, keeps unknown keys and preserves unknown roles', () => {
    expect(
      getActivityDetailEntries({
        role: 'auditor',
        extraNote: 'mantido',
        emptyText: '',
        missing: null,
        absent: undefined,
      }),
    ).toEqual([
      { key: 'role', label: 'Perfil', value: 'auditor' },
      { key: 'extraNote', label: 'extraNote', value: 'mantido' },
    ]);
  });

  it('returns an empty list for password reset and missing details', () => {
    expect(getActivityDetailEntries({})).toEqual([]);
    expect(getActivityDetailEntries(undefined)).toEqual([]);
    expect(getActivityDetailEntries(null)).toEqual([]);
  });
});

describe('formatActivityDetailsSummary', () => {
  it('joins translated fields with a middle dot', () => {
    expect(
      formatActivityDetailsSummary({
        targetUsername: 'user_44',
        targetRole: UserRole.Viewer,
        targetName: 'Tânia Mariane Ana Rodrigues',
      }),
    ).toBe(
      `Usuário: user_44 · Perfil: ${ROLE_LABELS[UserRole.Viewer]} · Nome: Tânia Mariane Ana Rodrigues`,
    );
  });

  it('returns an em dash when there is nothing to show', () => {
    expect(formatActivityDetailsSummary({})).toBe('—');
    expect(formatActivityDetailsSummary(undefined)).toBe('—');
  });
});
