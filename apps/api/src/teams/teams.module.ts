import { Module } from '@nestjs/common';
import { AttachmentsModule } from '../attachments/attachments.module.js';
import { AuditModule } from '../audit/audit.module.js';
import { TeamsController } from './teams.controller.js';
import { TeamsService } from './teams.service.js';

@Module({
  // AuditModule: bitácora de equipos. AttachmentsModule: borrar los
  // archivos del almacén al eliminar un equipo.
  imports: [AuditModule, AttachmentsModule],
  controllers: [TeamsController],
  providers: [TeamsService],
})
export class TeamsModule {}
