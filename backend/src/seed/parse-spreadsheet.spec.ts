import * as ExcelJS from 'exceljs';
import { AccidentSource, AccidentType } from '@sost/shared';
import { parseCatSpreadsheetBuffer } from './parse-spreadsheet';

async function buildMinimalWorkbookBuffer(rows: unknown[][]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Relatórios_CAT');
  sheet.addRow([
    'Nº do Relatório',
    'Empresa',
    'Nº da CAT',
    'Vitima(s) do Acidente',
    'Sexo',
    'Função',
    'Mês',
    'Setor',
    'Lotação do Funcionário',
    'Data do Acidente',
    'Ano de Emissão',
    'Data de emissão',
    'Hora do Acidente',
    'Parte do Corpo Atingida',
    'Agente Causador',
    'Tipo do Acidente',
    'CID',
    'Dias Afastado',
    'Setor destinatário',
    'Assunto',
    'CI Atrelada/ SEI',
    'Prazo Para Resposta',
    'Prazo Restante',
    'Situação',
    'Observações',
  ]);
  for (const row of rows) {
    sheet.addRow(row);
  }
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

describe('parseCatSpreadsheetBuffer', () => {
  it('parses rows and applies requested source', async () => {
    const buffer = await buildMinimalWorkbookBuffer([
      [
        1,
        'EBSERH',
        '2024.999.001-0/01',
        'João Teste',
        'M',
        'Técnico',
        'Junho',
        'UTI',
        'HU',
        new Date('2024-06-10'),
        2024,
        new Date('2024-06-11'),
        '10:00',
        'Mão',
        'Queda',
        'Típico',
        'S61',
        3,
        'SOST',
        'Assunto',
        'SEI-1',
        null,
        '',
        'Atendida',
        'Obs',
      ],
    ]);

    const result = await parseCatSpreadsheetBuffer(buffer, {
      source: AccidentSource.Import,
    });

    expect(result.skipped).toBe(0);
    expect(result.docs).toHaveLength(1);
    expect(result.docs[0].catNumber).toBe('2024.999.001-0/01');
    expect(result.docs[0].victimName).toBe('João Teste');
    expect(result.docs[0].accidentType).toBe(AccidentType.Typical);
    expect(result.docs[0].source).toBe(AccidentSource.Import);
    expect(result.docs[0].accidentTime).toBe('10:00');
  });

  it('normalizes Excel Date accidentTime so commit MaxLength(50) can pass', async () => {
    const excelTime = new Date(1899, 11, 30, 12, 53, 32);
    expect(String(excelTime).length).toBeGreaterThan(50);

    const buffer = await buildMinimalWorkbookBuffer([
      [
        3,
        'EBSERH',
        '2024.999.003-0/01',
        'Hora Excel',
        'M',
        null,
        null,
        null,
        null,
        new Date('2024-06-10'),
        2024,
        null,
        excelTime,
        null,
        null,
        'Típico',
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
      ],
    ]);

    const result = await parseCatSpreadsheetBuffer(buffer, {
      source: AccidentSource.Import,
    });
    expect(result.docs).toHaveLength(1);
    expect(result.docs[0].accidentTime).toBe('12:53:32');
    expect(result.docs[0].accidentTime!.length).toBeLessThanOrEqual(50);
  });

  it('defaults source to seed for CLI compatibility', async () => {
    const buffer = await buildMinimalWorkbookBuffer([
      [
        2,
        'EBSERH',
        '2024.999.002-0/01',
        'Ana Seed',
        'F',
        null,
        null,
        null,
        null,
        new Date('2024-01-01'),
        2024,
        null,
        null,
        null,
        null,
        'Trajeto',
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
      ],
    ]);

    const result = await parseCatSpreadsheetBuffer(buffer);
    expect(result.docs[0].source).toBe(AccidentSource.Seed);
    expect(result.docs[0].accidentType).toBe(AccidentType.Commute);
  });
});
