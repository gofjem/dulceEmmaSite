import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma.module';
import { RecetasController } from './recetas.controller';
import { RecetasService } from './recetas.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [RecetasController],
  providers: [RecetasService],
})
export class RecetasModule {}
