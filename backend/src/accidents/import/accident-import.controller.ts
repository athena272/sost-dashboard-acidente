import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ActivityAction, UserRole } from '@sost/shared';
import { ActivityLogsService } from '../../activity-logs/activity-logs.service';
import { CurrentUser, type AuthUser } from '../../auth/current-user.decorator';
import { Roles } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { AccidentImportService } from './accident-import.service';
import { CommitImportDto } from './dto/commit-import.dto';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

@Controller('accidents/import')
@UseGuards(RolesGuard)
export class AccidentImportController {
  constructor(
    private readonly importService: AccidentImportService,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  @Post('preview')
  @Roles(UserRole.Editor, UserRole.Admin)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_UPLOAD_BYTES },
    }),
  )
  preview(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Envie um arquivo .xlsx no campo "file"');
    }
    return this.importService.preview(file);
  }

  @Post('commit')
  @Roles(UserRole.Editor, UserRole.Admin)
  async commit(
    @Body() dto: CommitImportDto,
    @CurrentUser() user: AuthUser,
  ) {
    const result = await this.importService.commit(dto.rows);
    await this.activityLogs.record({
      action: ActivityAction.AccidentImport,
      entityType: 'accident',
      actorUserId: user.userId,
      actorUsername: user.username,
      details: {
        inserted: result.inserted,
        skippedDuplicate: result.skippedDuplicate,
        failed: result.failed,
        requested: dto.rows.length,
      },
    });
    return result;
  }
}
