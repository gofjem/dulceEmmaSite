import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CreateCompraDto } from './insumos.dto';
import { InsumosService } from './insumos.service';

@Controller('compras')
@UseGuards(AuthGuard)
export class ComprasController {
  constructor(private readonly service: InsumosService) {}

  @Get() list() { return this.service.listCompras(); }
  @Post() create(@Body() dto: CreateCompraDto) { return this.service.registrarCompra(dto); }
}
