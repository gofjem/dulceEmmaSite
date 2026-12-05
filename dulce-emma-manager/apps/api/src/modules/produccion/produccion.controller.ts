import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CreateProduccionDto } from './produccion.dto';
import { ProduccionService } from './produccion.service';

@Controller('produccion')
@UseGuards(AuthGuard)
export class ProduccionController {
  constructor(private readonly service: ProduccionService) {}

  @Get() list() { return this.service.list(); }
  @Post() create(@Body() body: CreateProduccionDto) { return this.service.create(body); }
}
