import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActivityLogsModule } from '../activity-logs/activity-logs.module';
import { Accident, AccidentSchema } from './accident.schema';
import { AccidentsController } from './accidents.controller';
import { AccidentsService } from './accidents.service';
import { AccidentImportController } from './import/accident-import.controller';
import { AccidentImportService } from './import/accident-import.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Accident.name, schema: AccidentSchema },
    ]),
    ActivityLogsModule,
  ],
  controllers: [AccidentImportController, AccidentsController],
  providers: [AccidentsService, AccidentImportService],
  exports: [AccidentsService, MongooseModule],
})
export class AccidentsModule {}
