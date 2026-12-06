import 'reflect-metadata';
import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './modules/app.module';

async function bootstrap() {
  if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET is required in production.');
  }
  const extraOrigins = (process.env.WEB_ORIGIN ?? '')
    .split(',')
    .map((o) => o.trim().replace(/^["']+|["']+$/g, ''))
    .filter(Boolean);
  const allowedOrigins = new Set([
    'http://localhost:5173',
    'https://dulce-emma-manager.vercel.app',
    ...extraOrigins,
  ]);
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/health', (_req: unknown, res: { json: (o: object) => void }) => res.json({ ok: true }));
  await app.listen(Number(process.env.PORT ?? process.env.API_PORT ?? 3000));
}
bootstrap();
