import * as fs from 'fs';
import * as path from 'path';
import * as ExcelJS from 'exceljs';

async function main() {
  const src = path.resolve(
    __dirname,
    '../../spreadsheet/Controle dos documentos do SOST - SEGURANÇA 2 (version 1).xlsb.xlsx',
  );
  const dest = path.resolve(
    __dirname,
    '../../spreadsheet/import-teste-manual.xlsx',
  );
  fs.copyFileSync(src, dest);

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(dest);
  const sheet =
    workbook.getWorksheet('Relatórios_CAT') ??
    workbook.worksheets.find((ws) =>
      String(ws.name)
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .includes('relatorios'),
    ) ??
    workbook.worksheets[0];

  if (!sheet) {
    throw new Error('Aba Relatórios_CAT não encontrada');
  }

  const existingCat =
    String(sheet.getRow(2).getCell(3).value ?? '').trim() ||
    '2014.390.671-2/01';

  const headerCount = Math.max(sheet.getRow(1).cellCount, 25);

  function makeRow(values: Record<number, unknown>): unknown[] {
    const row: unknown[] = Array.from({ length: headerCount }, () => null);
    for (const [idx, val] of Object.entries(values)) {
      row[Number(idx)] = val;
    }
    return row;
  }

  const newRows = [
    makeRow({
      0: 9001,
      1: 'EBSERH',
      2: 'TESTE-IMPORT-2026-001',
      3: 'Fulano Importacao Teste',
      4: 'M',
      5: 'Tecnico de Enfermagem',
      6: 'Dezembro',
      7: 'UTI',
      8: 'Hospital Universitario',
      9: new Date('2026-01-15'),
      10: 2026,
      11: new Date('2026-01-16'),
      12: '09:30',
      13: 'Mao',
      14: 'Queda de mesmo nivel',
      15: 'Tipico',
      16: 'S61',
      17: 2,
      18: 'SOST',
      19: 'Importacao manual de teste',
      23: 'Acompanhar',
      24: 'Linha ficticia para testar import (nova CAT)',
    }),
    makeRow({
      0: 9002,
      1: 'EBSERH',
      2: 'TESTE-IMPORT-2026-002',
      3: 'Ciclana Importacao Teste',
      4: 'F',
      5: 'Enfermeira',
      6: 'Janeiro',
      7: 'Centro Cirurgico',
      8: 'Hospital Universitario',
      9: new Date('2026-02-03'),
      10: 2026,
      11: new Date('2026-02-04'),
      12: '14:00',
      13: 'Pe',
      14: 'Material perfurocortante',
      15: 'Tipico',
      16: 'W46',
      17: 0,
      18: 'SOST',
      19: 'Importacao manual de teste 2',
      23: 'Atendida',
      24: 'Segunda linha ficticia (nova CAT)',
    }),
    makeRow({
      0: 9003,
      1: 'EBSERH',
      2: 'TESTE-IMPORT-2026-003',
      3: 'Beltrano Trajeto Teste',
      4: 'M',
      5: 'Auxiliar Administrativo',
      6: 'Marco',
      7: 'Administrativo',
      8: 'Hospital Universitario',
      9: new Date('2026-03-10'),
      10: 2026,
      15: 'Trajeto',
      23: 'Nao informado',
      24: 'Terceira linha ficticia (nova CAT)',
    }),
    makeRow({
      0: 9004,
      1: 'EBSERH',
      2: existingCat,
      3: 'Duplicata Importacao Teste',
      4: 'F',
      5: 'Medica',
      9: new Date('2026-04-01'),
      10: 2026,
      15: 'Tipico',
      24: 'Linha com CAT ja existente — deve aparecer como duplicata',
    }),
  ];

  for (const values of newRows) {
    sheet.addRow(values);
  }

  await workbook.xlsx.writeFile(dest);
  // eslint-disable-next-line no-console
  console.log(`Wrote ${dest}`);
  // eslint-disable-next-line no-console
  console.log(`Existing CAT used for duplicate: ${existingCat}`);
  // eslint-disable-next-line no-console
  console.log(`Added rows: ${newRows.length}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
