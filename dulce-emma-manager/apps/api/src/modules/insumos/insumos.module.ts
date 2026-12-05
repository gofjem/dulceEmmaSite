import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma.module';
import { ComprasController } from './compras.controller';
import { InsumosController } from './insumos.controller';
import { InsumosService } from './insumos.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [InsumosController, ComprasController],
  providers: [InsumosService],
})
export class InsumosModule {}
