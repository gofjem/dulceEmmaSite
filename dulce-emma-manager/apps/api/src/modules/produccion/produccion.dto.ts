import { Type } from 'class-transformer';
import { IsArray, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';

export class InsumoOverrideDto {
  @IsString() @MinLength(1) insumoId!: string;
  @IsNumber() @Min(0.001) cantidadUsada!: number;
}

export class CreateProduccionDto {
  @IsString() @MinLength(1) productoId!: string;
  @IsInt() @Min(1) cantidad!: number;
  @IsOptional() @IsString() @MaxLength(500) notas?: string;
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InsumoOverrideDto)
  insumoOverrides?: InsumoOverrideDto[];
}

export class ProducirRellenoDto {
  @IsString() @MinLength(1) rellenoId!: string;
  @IsNumber() @Min(0.001) cantidad!: number;
  @IsOptional() @IsString() @MaxLength(500) notas?: string;
}
