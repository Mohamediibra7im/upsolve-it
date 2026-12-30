import { configureHttpApplication } from './common/http/configure-http';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { validateEnv } from './config/env.validation';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const logger = app.get(Logger);

  const config = app.get(ConfigService);
  validateEnv(config);
  const port = Number(config.get<string>('PORT') ?? 3000);
  configureHttpApplication(app, config);

  // API docs at /docs, for development. Nothing reaches them in production,
  // where describing every endpoint only costs start-up time and memory.
  if (config.get<string>('NODE_ENV') !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Upsolve It - Intelligence Engine')
      .setDescription(
        'The scalable intelligence engine powering the Upsolve It tactical platform.',
      )
      .setVersion('2.0')
      .addTag('Intelligence')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document, {
      customSiteTitle: 'Upsolve It - Protocol Docs',
      swaggerOptions: { persistAuthorization: true },
    });
  }

  // On `docker stop`: finish open requests, close the database, then exit.
  // Exits by itself because a container's first process ignores a re-sent signal.
  app.enableShutdownHooks(['SIGTERM', 'SIGINT'], { useProcessExit: true });

  // Bind every interface, IPv4 and IPv6: the web process reaches this API
  // over a private network.
  await app.listen(port, '::');
  logger.log(`Application is running on port ${port}`);
}

bootstrap().catch((err) => {
  // Logger not guaranteed available if bootstrap fails; keep console.error
  console.error('Failed to bootstrap application:', err);
  process.exit(1);
});
