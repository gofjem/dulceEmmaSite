import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { CreateInsumoDto, UpdateInsumoDto } from './insumos.dto';
import { InsumosService } from './insumos.service';

@Controller('insumos')
@UseGuards(AuthGuard)
export class InsumosController {
  constructor(private readonly service: InsumosService) {}

  @Get() list() { return this.service.list(); }
  @Post() create(@Body() dto: CreateInsumoDto) { return this.service.create(dto); }
  @Patch(':id') update(@Param('id') id: string, @Body() dto: UpdateInsumoDto) { return this.service.update(id, dto); }
  @Delete(':id') remove(@Param('id') id: string) { return this.service.remove(id); }
}
