import {
  normalizeAccidentTime,
  normalizeAccidentType,
  normalizeSex,
  normalizeStatus,
  isLikelyGarbageRow,
} from './normalization';
import { AccidentType, AccidentStatus, Sex } from '@sost/shared';

describe('normalization', () => {
  it('normalizes accident types with typos and accents', () => {
    expect(normalizeAccidentType('Típico')).toBe(AccidentType.Typical);
    expect(normalizeAccidentType('Tipico')).toBe(AccidentType.Typical);
    expect(normalizeAccidentType('Trajeto')).toBe(AccidentType.Commute);
    expect(normalizeAccidentType('Acidente de Trajeto')).toBe(AccidentType.Commute);
    expect(normalizeAccidentType('Doença Ocupacional')).toBe(
      AccidentType.OccupationalDisease,
    );
  });

  it('normalizes sex', () => {
    expect(normalizeSex('M')).toBe(Sex.Male);
    expect(normalizeSex('Fem')).toBe(Sex.Female);
  });

  it('normalizes status typos', () => {
    expect(normalizeStatus('Arquivar')).toBe(AccidentStatus.Archive);
    expect(normalizeStatus('Aquivar')).toBe(AccidentStatus.Archive);
    expect(normalizeStatus('Acompanhar')).toBe(AccidentStatus.FollowUp);
  });

  it('detects garbage summary rows', () => {
    expect(isLikelyGarbageRow({ company: '29' })).toBe(true);
    expect(
      isLikelyGarbageRow({
        company: 'EBSERH',
        catNumber: '2014.390.671-2/01',
        victimName: 'Eduardo',
      }),
    ).toBe(false);
  });

  it('normalizes Excel Date accident times to a short clock string', () => {
    const excelTime = new Date(1899, 11, 30, 12, 53, 32);
    expect(normalizeAccidentTime(excelTime)).toBe('12:53:32');
    expect(normalizeAccidentTime(excelTime)!.length).toBeLessThanOrEqual(50);
  });

  it('normalizes Excel fractional times and already formatted clocks', () => {
    expect(normalizeAccidentTime(0.5)).toBe('12:00');
    expect(normalizeAccidentTime('8:15')).toBe('08:15');
    expect(normalizeAccidentTime('08:15:00')).toBe('08:15');
    expect(normalizeAccidentTime('08:15:30')).toBe('08:15:30');
  });

  it('extracts clock time from Date.toString() longer than 50 characters', () => {
    const longDateString =
      'Sat Dec 30 1899 12:53:32 GMT-0306 (Horário Padrão de Brasília)';
    expect(longDateString.length).toBeGreaterThan(50);
    expect(normalizeAccidentTime(longDateString)).toBe('12:53:32');
  });

  it('keeps short free-text times and drops empty values', () => {
    expect(normalizeAccidentTime('manhã')).toBe('manhã');
    expect(normalizeAccidentTime('')).toBeUndefined();
    expect(normalizeAccidentTime(null)).toBeUndefined();
  });
});
