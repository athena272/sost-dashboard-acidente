import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { AccidentType } from '@sost/shared';
import { CommitImportDto } from './commit-import.dto';

describe('ValidationPipe + CommitImportDto', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  async function validate(body: unknown) {
    return pipe.transform(body, {
      type: 'body',
      metatype: CommitImportDto,
    });
  }

  const validRow = {
    company: 'EBSERH',
    victimName: 'Maria Silva',
    accidentDate: '2024-03-10',
    emissionYear: 2024,
    accidentType: AccidentType.Typical,
  };

  it('accepts import rows whose accidentTime is an Excel Date.toString()', async () => {
    const longDateString =
      'Sat Dec 30 1899 12:53:32 GMT-0306 (Horário Padrão de Brasília)';
    expect(longDateString.length).toBeGreaterThan(50);

    const result = await validate({
      rows: [
        {
          ...validRow,
          catNumber: 'TIME-1',
          accidentTime: longDateString,
          clientRowId: 'row-374',
        },
      ],
    });

    expect(result.rows[0].accidentTime).toBe('12:53:32');
  });

  it('still rejects empty commit batches', async () => {
    await expect(validate({ rows: [] })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
