import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { ReplaceRecetaDto } from './recetas.dto';
import { RecetasService } from './recetas.service';

@Controller('recetas')
@UseGuards(AuthGuard)
export class RecetasController {
  constructor(private readonly service: RecetasService) {}

  @Get(':productoId') get(@Param('productoId') id: string) { return this.service.getByProductoId(id); }
  @Put(':productoId') replace(@Param('productoId') id: string, @Body() body: ReplaceRecetaDto) { return this.service.replace(id, body.lineas); }
}
