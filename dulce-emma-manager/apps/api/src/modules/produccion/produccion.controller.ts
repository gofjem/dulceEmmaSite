import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CreateProduccionDto, ProducirRellenoDto } from './produccion.dto';
import { ProduccionService } from './produccion.service';

@Controller('produccion')
@UseGuards(AuthGuard)
export class ProduccionController {
  constructor(private readonly service: ProduccionService) {}

  @Get() list() { return this.service.list(); }
  @Post() create(@Body() body: CreateProduccionDto) { return this.service.create(body); }
  @Get('relleno') listRellenos() { return this.service.listRellenos(); }
  @Post('relleno') createRelleno(@Body() body: ProducirRellenoDto) { return this.service.createRelleno(body); }
}
