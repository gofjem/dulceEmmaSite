import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { ReplaceRecetaDto, ReplaceRecetaRellenoDto } from './recetas.dto';
import { RecetasService } from './recetas.service';

@Controller('recetas')
@UseGuards(AuthGuard)
export class RecetasController {
  constructor(private readonly service: RecetasService) {}

  @Get('relleno/:rellenoId') getForRelleno(@Param('rellenoId') id: string) { return this.service.getByRellenoId(id); }
  @Put('relleno/:rellenoId') replaceForRelleno(@Param('rellenoId') id: string, @Body() body: ReplaceRecetaRellenoDto) { return this.service.replaceRelleno(id, body.lineas, body.rendimiento); }
  @Get(':productoId') get(@Param('productoId') id: string) { return this.service.getByProductoId(id); }
  @Put(':productoId') replace(@Param('productoId') id: string, @Body() body: ReplaceRecetaDto) { return this.service.replace(id, body.lineas); }
}
