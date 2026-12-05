import { Type } from 'class-transformer';
import { IsArray, IsNumber, IsString, Min, ValidateNested } from 'class-validator';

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
