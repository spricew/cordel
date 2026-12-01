import { Transform } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { TASK_PRIORITIES, TASK_STATUSES } from './create-task.dto.js';
import type { Priority, TaskStatus } from '@cordel/types';

export class UpdateTaskDto {
  @Transform(({ value }: { value: unknown }): unknown =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsOptional()
  @IsString({ message: 'El título debe ser texto' })
  @MinLength(1, { message: 'El título es obligatorio' })
  @MaxLength(150, { message: 'El título no puede superar 150 caracteres' })
  public title?: string;

  // Cadena vacía borra la descripción (queda en null).
  @Transform(({ value }: { value: unknown }): unknown => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  @IsOptional()
  @IsString({ message: 'La descripción debe ser texto' })
  public description?: string | null;

  // Cadena vacía quita al responsable (queda en null).
  @Transform(({ value }: { value: unknown }): unknown => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  @IsOptional()
  @IsString({ message: 'El responsable debe ser un id de usuario' })
  public assigneeId?: string | null;

  // Cadena vacía quita la fecha límite (queda en null).
  @Transform(({ value }: { value: unknown }): unknown => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha límite debe ser una fecha ISO' })
  public dueDate?: string | null;

  @IsOptional()
  @IsEnum(TASK_PRIORITIES, {
    message: 'La prioridad debe ser LOW, MEDIUM, HIGH o URGENT',
  })
  public priority?: Priority;

  @IsOptional()
  @IsEnum(TASK_STATUSES, {
    message: 'El estado debe ser PENDING, IN_PROGRESS, DONE o BLOCKED',
  })
  public status?: TaskStatus;
}
