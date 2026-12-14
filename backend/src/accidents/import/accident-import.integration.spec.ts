import { Test } from '@nestjs/testing';
import { getModelToken, MongooseModule } from '@nestjs/mongoose';
import { Model, connect, disconnect } from 'mongoose';
import * as ExcelJS from 'exceljs';
import { AccidentSource, AccidentType } from '@sost/shared';
import { Accident, AccidentDocument, AccidentSchema } from '../accident.schema';
import { AccidentImportService } from './accident-import.service';

const TEST_URI =
  process.env.MONGODB_URI_TEST ??
  'mongodb://localhost:27017/sost-dashboard-test';

async function workbookWithRows(
  dataRows: Array<Record<string, unknown>>,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Relatórios_CAT');
  const headers = [
    'Empresa',
    'Nº da CAT',
    'Vitima(s) do Acidente',
    'Data do Acidente',
    'Ano de Emissão',
    'Tipo do Acidente',
    'Hora do Acidente',
  ];
  sheet.addRow(headers);
  for (const row of dataRows) {
    sheet.addRow([
      row.company,
      row.catNumber,
      row.victimName,
      row.accidentDate,
      row.emissionYear,
      row.accidentType,
      row.accidentTime,
    ]);
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

describe('AccidentImportService (integration)', () => {
  let importService: AccidentImportService;
  let accidentModel: Model<AccidentDocument>;

  beforeAll(async () => {
    await connect(TEST_URI);

    const moduleRef = await Test.createTestingModule({
      imports: [
        MongooseModule.forRoot(TEST_URI),
        MongooseModule.forFeature([
          { name: Accident.name, schema: AccidentSchema },
        ]),
      ],
      providers: [AccidentImportService],
    }).compile();

    importService = moduleRef.get(AccidentImportService);
    accidentModel = moduleRef.get(getModelToken(Accident.name));
  }, 30000);

  afterAll(async () => {
    if (accidentModel) {
      await accidentModel.db.dropDatabase();
    }
    await disconnect();
  });

  afterEach(async () => {
    if (accidentModel) {
      await accidentModel.deleteMany({});
    }
  });

  it('preview flags existing CAT and commit inserts only new with source=import', async () => {
    await accidentModel.create({
      company: 'EBSERH',
      catNumber: 'EXISTING-CAT-1',
      victimName: 'Já Existe',
      accidentDate: new Date('2023-01-01'),
      emissionYear: 2023,
      accidentType: AccidentType.Typical,
      source: AccidentSource.Seed,
    });

    const buffer = await workbookWithRows([
      {
        company: 'EBSERH',
        catNumber: 'EXISTING-CAT-1',
        victimName: 'Duplicada',
        accidentDate: new Date('2024-02-01'),
        emissionYear: 2024,
        accidentType: 'Típico',
      },
      {
        company: 'EBSERH',
        catNumber: 'NEW-CAT-IMPORT-1',
        victimName: 'Nova Pessoa',
        accidentDate: new Date('2024-03-01'),
        emissionYear: 2024,
        accidentType: 'Típico',
      },
    ]);

    const preview = await importService.preview({
      buffer,
      originalname: 'teste.xlsx',
      mimetype:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: buffer.length,
    } as Express.Multer.File);

    expect(preview.summary.duplicateCatCount).toBe(1);
    expect(preview.summary.newCount).toBe(1);

    const toCommit = preview.rows
      .filter((row) => row.selected)
      .map((row) => ({
        ...row.data,
        company: row.data.company!,
        victimName: row.data.victimName!,
        accidentDate: row.data.accidentDate!,
        emissionYear: row.data.emissionYear!,
        accidentType: row.data.accidentType!,
        clientRowId: row.clientRowId,
      }));

    const result = await importService.commit(toCommit);
    expect(result.inserted).toBe(1);
    expect(result.skippedDuplicate).toBe(0);

    const imported = await accidentModel
      .findOne({ catNumber: 'NEW-CAT-IMPORT-1' })
      .lean()
      .exec();
    expect(imported?.source).toBe(AccidentSource.Import);
    expect(imported?.victimName).toBe('Nova Pessoa');

    const stillOneExisting = await accidentModel
      .countDocuments({ catNumber: 'EXISTING-CAT-1' })
      .exec();
    expect(stillOneExisting).toBe(1);
  });

  it('commit skips CAT that appeared in DB between preview and commit', async () => {
    const result = await importService.commit([
      {
        company: 'EBSERH',
        catNumber: 'RACE-CAT-1',
        victimName: 'Primeira',
        accidentDate: '2024-05-01',
        emissionYear: 2024,
        accidentType: AccidentType.Typical,
      },
      {
        company: 'EBSERH',
        catNumber: 'RACE-CAT-1',
        victimName: 'Segunda',
        accidentDate: '2024-05-02',
        emissionYear: 2024,
        accidentType: AccidentType.Typical,
      },
    ]);

    expect(result.inserted).toBe(1);
    expect(result.skippedDuplicate).toBe(1);
  });

  it('preview+commit accepts Excel Date accidentTime without MaxLength failure', async () => {
    const excelTime = new Date(1899, 11, 30, 12, 53, 32);
    const buffer = await workbookWithRows([
      {
        company: 'EBSERH',
        catNumber: 'TIME-CAT-IMPORT-1',
        victimName: 'Hora Excel',
        accidentDate: new Date('2024-04-01'),
        emissionYear: 2024,
        accidentType: 'Típico',
        accidentTime: excelTime,
      },
    ]);

    const preview = await importService.preview({
      buffer,
      originalname: 'hora.xlsx',
      mimetype:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: buffer.length,
    } as Express.Multer.File);

    const selected = preview.rows.filter((row) => row.selected);
    expect(selected).toHaveLength(1);
    expect(selected[0].data.accidentTime).toBe('12:53:32');
    expect(selected[0].data.accidentTime!.length).toBeLessThanOrEqual(50);

    const result = await importService.commit(
      selected.map((row) => ({
        ...row.data,
        company: row.data.company!,
        victimName: row.data.victimName!,
        accidentDate: row.data.accidentDate!,
        emissionYear: row.data.emissionYear!,
        accidentType: row.data.accidentType!,
        clientRowId: row.clientRowId,
      })),
    );
    expect(result.inserted).toBe(1);

    const imported = await accidentModel
      .findOne({ catNumber: 'TIME-CAT-IMPORT-1' })
      .lean()
      .exec();
    expect(imported?.accidentTime).toBe('12:53:32');
  });
});
