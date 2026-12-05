import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { RemindersModule } from './reminders/reminders.module';
import { ProductosModule } from './productos/productos.module';
import { InsumosModule } from './insumos/insumos.module';
import { RecetasModule } from './recetas/recetas.module';
import { ProduccionModule } from './produccion/produccion.module';
import { VentasModule } from './ventas/ventas.module';

@Module({
  imports: [ScheduleModule.forRoot(), PrismaModule, AuthModule, RemindersModule, ProductosModule, InsumosModule, RecetasModule, ProduccionModule, VentasModule],
  controllers: [TasksController],
  providers: [TasksService],
})
export class AppModule {}
