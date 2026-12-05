import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma.module';
import { VentasController } from './ventas.controller';
import { VentasService } from './ventas.service';

@Module({
  imports: [PrismaModule],
  controllers: [VentasController],
  providers: [VentasService],
})
export class VentasModule {}
