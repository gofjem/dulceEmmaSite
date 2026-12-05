import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma.module';
import { RecetasController } from './recetas.controller';
import { RecetasService } from './recetas.service';

@Module({
  imports: [PrismaModule],
  controllers: [RecetasController],
  providers: [RecetasService],
})
export class RecetasModule {}
