import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsString, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';

export class CreateVentaLineaInputDto {
  @IsOptional() @IsString() productoId?: string;
  @IsString() @MinLength(1) @MaxLength(200) nombreProducto!: string;
  @IsInt() @Min(1) cantidad!: number;
  @IsInt() @Min(0) precioUnitario!: number;
}

export class CreateVentaDto {
  @IsOptional() @IsString() @MaxLength(500) notas?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateVentaLineaInputDto)
  lineas!: CreateVentaLineaInputDto[];
}
