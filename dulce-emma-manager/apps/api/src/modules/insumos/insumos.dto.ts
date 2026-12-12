import { IsDateString, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateInsumoDto {
  @IsString() @MinLength(1) @MaxLength(200) nombre!: string;
  @IsString() @MinLength(1) @MaxLength(20) unidad!: string;
  @IsOptional() @IsNumber() @Min(0) stockMinimo?: number;
  @IsOptional() @IsInt() @Min(0) costoUnitario?: number;
  @IsOptional() esRelleno?: boolean;
  @IsOptional() @IsString() @MaxLength(50) unidadCompra?: string;
  @IsOptional() @IsNumber() @Min(0) cantPorUnidad?: number;
}

export class UpdateInsumoDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(200) nombre?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(20) unidad?: string;
  @IsOptional() @IsNumber() @Min(0) stockMinimo?: number;
  @IsOptional() @IsInt() @Min(0) costoUnitario?: number;
  @IsOptional() @IsString() @MaxLength(50) unidadCompra?: string;
  @IsOptional() @IsNumber() @Min(0) cantPorUnidad?: number;
}

export class CreateCompraDto {
  @IsString() insumoId!: string;
  @IsNumber() @Min(0.001) cantidad!: number;
  @IsInt() @Min(0) precioTotal!: number;
  @IsOptional() @IsDateString() fecha?: string;
  @IsOptional() @IsString() @MaxLength(200) proveedor?: string;
  @IsOptional() @IsString() @MaxLength(500) notas?: string;
}
