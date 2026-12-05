import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CreateVentaDto } from './ventas.dto';
import { VentasService } from './ventas.service';

@Controller('ventas')
@UseGuards(AuthGuard)
export class VentasController {
  constructor(private readonly service: VentasService) {}

  @Get()
  list(@Query('desde') desde?: string, @Query('hasta') hasta?: string) {
    const { d, h } = this.parseRange(desde, hasta);
    return this.service.list(d, h);
  }

  @Post() create(@Body() body: CreateVentaDto) { return this.service.create(body); }

  @Post('sync') sync() { return this.service.sync(); }

  @Get('resumen')
  resumen(@Query('desde') desde?: string, @Query('hasta') hasta?: string) {
    const { d, h } = this.parseRange(desde, hasta);
    return this.service.resumen(d, h);
  }

  private parseRange(desde?: string, hasta?: string) {
    const hoy = new Date();
    const h = hasta ? new Date(hasta + 'T23:59:59Z') : hoy;
    const d = desde
      ? new Date(desde + 'T00:00:00Z')
      : new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), 1));
    return { d, h };
  }
}
