import { Type } from 'class-transformer';
import { IsArray, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';

export class RecetaLineaInputDto {
  @IsString() insumoId!: string;
  @IsNumber() @Min(0.001) cantidad!: number;
}

export class ReplaceRecetaDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecetaLineaInputDto)
  lineas!: RecetaLineaInputDto[];
}

export class ReplaceRecetaRellenoDto extends ReplaceRecetaDto {
  @IsOptional() @IsNumber() @Min(0.001) rendimiento?: number;
}
