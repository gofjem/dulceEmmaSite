import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma.module';
import { ProduccionController } from './produccion.controller';
import { ProduccionService } from './produccion.service';

@Module({
  imports: [PrismaModule],
  controllers: [ProduccionController],
  providers: [ProduccionService],
})
export class ProduccionModule {}
