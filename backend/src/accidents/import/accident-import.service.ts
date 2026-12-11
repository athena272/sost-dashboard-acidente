import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AccidentSource } from '@sost/shared';
import { parseCatSpreadsheetBuffer } from '../../seed/parse-spreadsheet';
import { Accident, AccidentDocument } from '../accident.schema';
import { CreateAccidentDto } from '../dto/create-accident.dto';
import {
  classifyImportRows,
  normalizeCatNumber,
  softDuplicateKey,
  toDateKey,
  type ClassifiedImportRow,
  type ImportPreviewData,
} from './classify-import-rows';
import type { CommitImportRowDto } from './dto/commit-import.dto';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type ImportPreviewResponse = {
  rows: ClassifiedImportRow[];
  summary: {
    total: number;
    newCount: number;
    duplicateCatCount: number;
    invalidCount: number;
    softDuplicateCount: number;
    parseSkipped: number;
    parseErrors: string[];
  };
};

export type ImportCommitResponse = {
  inserted: number;
  skippedDuplicate: number;
  failed: number;
  errors: string[];
};

@Injectable()
export class AccidentImportService {
  constructor(
    @InjectModel(Accident.name)
    private readonly accidentModel: Model<AccidentDocument>,
  ) {}

  private assertXlsxFile(file: Express.Multer.File | undefined) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Envie um arquivo .xlsx');
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('Arquivo maior que 5 MB');
    }
    const name = (file.originalname ?? '').toLowerCase();
    const mime = (file.mimetype ?? '').toLowerCase();
    const okExt = name.endsWith('.xlsx');
    const okMime =
      !mime ||
      mime.includes('spreadsheet') ||
      mime.includes('excel') ||
      mime === 'application/octet-stream' ||
      mime === 'application/zip';
    if (!okExt || !okMime) {
      throw new BadRequestException('Formato inválido: use um arquivo .xlsx');
    }
  }

  private mapDates(dto: CreateAccidentDto) {
    return {
      ...dto,
      accidentDate: dto.accidentDate ? new Date(dto.accidentDate) : undefined,
      emissionDate: dto.emissionDate ? new Date(dto.emissionDate) : undefined,
      responseDeadline: dto.responseDeadline
        ? new Date(dto.responseDeadline)
        : undefined,
    };
  }

  async preview(file: Express.Multer.File): Promise<ImportPreviewResponse> {
    this.assertXlsxFile(file);

    let parseResult;
    try {
      parseResult = await parseCatSpreadsheetBuffer(file.buffer, {
        source: AccidentSource.Import,
      });
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error
          ? `Falha ao ler a planilha: ${error.message}`
          : 'Falha ao ler a planilha',
      );
    }

    const catNumbers = parseResult.docs
      .map((doc) => normalizeCatNumber(doc.catNumber))
      .filter(Boolean);

    const existingByCat = catNumbers.length
      ? await this.accidentModel
          .find({ catNumber: { $in: catNumbers } })
          .select({ _id: 1, catNumber: 1 })
          .lean()
          .exec()
      : [];

    const existingCatNumbers = new Set(
      existingByCat
        .map((doc) => normalizeCatNumber(doc.catNumber))
        .filter(Boolean),
    );

    const softKeys = [
      ...new Set(
        parseResult.docs
          .filter((doc) => !normalizeCatNumber(doc.catNumber))
          .map((doc) => softDuplicateKey(doc.victimName, doc.accidentDate))
          .filter((key): key is string => Boolean(key)),
      ),
    ];

    const softDuplicateKeys = new Set<string>();
    if (softKeys.length) {
      const orFilters = softKeys.map((key) => {
        const [victimName, accidentDateKey] = key.split('|');
        return {
          victimName: new RegExp(
            `^${victimName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
            'i',
          ),
          accidentDate: {
            $gte: new Date(`${accidentDateKey}T00:00:00.000Z`),
            $lte: new Date(`${accidentDateKey}T23:59:59.999Z`),
          },
        };
      });

      const softMatches = await this.accidentModel
        .find({ $or: orFilters })
        .select({ victimName: 1, accidentDate: 1, catNumber: 1 })
        .lean()
        .exec();

      for (const match of softMatches) {
        const key = softDuplicateKey(match.victimName, match.accidentDate);
        if (key) softDuplicateKeys.add(key);
      }
    }

    const rows = classifyImportRows(parseResult.docs, {
      existingCatNumbers,
      softDuplicateKeys,
    });

    return {
      rows,
      summary: {
        total: rows.length,
        newCount: rows.filter((r) => r.status === 'new').length,
        duplicateCatCount: rows.filter((r) => r.status === 'duplicate_cat')
          .length,
        invalidCount: rows.filter((r) => r.status === 'invalid').length,
        softDuplicateCount: rows.filter((r) => r.status === 'soft_duplicate')
          .length,
        parseSkipped: parseResult.skipped,
        parseErrors: parseResult.errors.slice(0, 50),
      },
    };
  }

  async commit(rows: CommitImportRowDto[]): Promise<ImportCommitResponse> {
    if (!rows.length) {
      throw new BadRequestException('Nenhum registro para importar');
    }

    const catNumbers = [
      ...new Set(
        rows
          .map((row) => normalizeCatNumber(row.catNumber))
          .filter(Boolean),
      ),
    ];

    const existing = catNumbers.length
      ? await this.accidentModel
          .find({ catNumber: { $in: catNumbers } })
          .select({ catNumber: 1 })
          .lean()
          .exec()
      : [];
    const existingCats = new Set(
      existing.map((doc) => normalizeCatNumber(doc.catNumber)).filter(Boolean),
    );

    let inserted = 0;
    let skippedDuplicate = 0;
    let failed = 0;
    const errors: string[] = [];
    const seenInBatch = new Set<string>();

    for (const row of rows) {
      const label = row.clientRowId ?? row.catNumber ?? row.victimName ?? '?';
      const cat = normalizeCatNumber(row.catNumber);

      if (cat && (existingCats.has(cat) || seenInBatch.has(cat))) {
        skippedDuplicate += 1;
        continue;
      }

      if (
        !row.company?.trim() ||
        !row.victimName?.trim() ||
        !row.accidentDate ||
        row.emissionYear === undefined ||
        !row.accidentType
      ) {
        failed += 1;
        errors.push(`${label}: campos obrigatórios incompletos`);
        continue;
      }

      try {
        await this.accidentModel.create({
          ...this.mapDates(row),
          source: AccidentSource.Import,
        });
        inserted += 1;
        if (cat) {
          seenInBatch.add(cat);
          existingCats.add(cat);
        }
      } catch (error) {
        const code = (error as { code?: number }).code;
        if (code === 11000) {
          skippedDuplicate += 1;
          if (cat) existingCats.add(cat);
        } else {
          failed += 1;
          errors.push(
            `${label}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
    }

    return {
      inserted,
      skippedDuplicate,
      failed,
      errors: errors.slice(0, 50),
    };
  }
}

/** Re-export helper for tests / FE alignment. */
export function previewDataAccidentDateKey(
  data: ImportPreviewData,
): string | undefined {
  return toDateKey(data.accidentDate);
}
