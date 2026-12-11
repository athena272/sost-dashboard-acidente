import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CreateAccidentDto } from '../../dto/create-accident.dto';

export class CommitImportRowDto extends CreateAccidentDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  clientRowId?: string;
}

export class CommitImportDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Selecione ao menos um registro para importar' })
  @ArrayMaxSize(2000, { message: 'Limite de 2000 registros por importação' })
  @ValidateNested({ each: true })
  @Type(() => CommitImportRowDto)
  rows!: CommitImportRowDto[];
}
