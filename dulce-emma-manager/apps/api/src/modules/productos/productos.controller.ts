import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { ProductosService } from './productos.service';

@Controller('productos')
@UseGuards(AuthGuard)
export class ProductosController {
  constructor(private readonly service: ProductosService) {}

  @Get() list() { return this.service.list(); }
  @Post('sync') sync() { return this.service.sync(); }
}
