import 'reflect-metadata';
import 'dotenv/config';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './modules/app.module';

async function bootstrap() {
  if (process.env.NODE_ENV === 'production' && !process.env.SESSION_SECRET) {
    throw new Error('SESSION_SECRET is required in production.');
  }
  const rawWebOrigin = process.env.WEB_ORIGIN ?? '';
  console.log('[cors] WEB_ORIGIN raw:', JSON.stringify(rawWebOrigin));
  const allowedOrigins = (rawWebOrigin || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/^["']+|["']+$/g, ''));
  console.log('[cors] allowedOrigins:', JSON.stringify(allowedOrigins));
  const app = await NestFactory.create(AppModule);
  app.enableCors({
    origin: (origin, callback) => {
      const allowed = !origin || allowedOrigins.includes(origin);
      console.log('[cors] check origin:', JSON.stringify(origin), '→', allowed);
      callback(null, allowed);
    },
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get('/health', (_req: unknown, res: { json: (o: object) => void }) => res.json({ ok: true }));
  await app.listen(Number(process.env.PORT ?? process.env.API_PORT ?? 3000));
}
bootstrap();
