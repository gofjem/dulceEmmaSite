import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { IsNumber, Min } from 'class-validator';
import { AuthGuard } from '../auth/auth.guard';
import { ProductosService } from './productos.service';

class PatchStockDto { @IsNumber() @Min(0) stock!: number; }

@Controller('productos')
@UseGuards(AuthGuard)
export class ProductosController {
  constructor(private readonly service: ProductosService) {}

  @Get() list() { return this.service.list(); }
  @Post('sync') sync() { return this.service.sync(); }
  @Patch(':id/stock') patchStock(@Param('id') id: string, @Body() dto: PatchStockDto) {
    return this.service.patchStock(id, dto.stock);
  }
}
