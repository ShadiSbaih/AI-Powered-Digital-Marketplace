import "reflect-metadata";
import { ConsoleLogger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import {
  ExpressAdapter,
  type NestExpressApplication,
} from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { configureApp } from "./common/bootstrap.js";
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(),
    { rawBody: true, logger: new ConsoleLogger({ json: true }) },
  );
  const config = app.get(ConfigService);
  configureApp(app);
  app.enableCors({
    origin: config.get<string>("CLIENT_ORIGIN", "http://localhost:5173"),
    credentials: true,
  });
  app.enableShutdownHooks();
  await app.listen(config.get<number>("PORT", 4000));
}
await bootstrap();
