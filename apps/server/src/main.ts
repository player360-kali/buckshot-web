import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { env } from "./env";
import { CustomIoAdapter } from "./custom-io.adapter";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    cors: {
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    },
  });

  app.setGlobalPrefix("api");

  app.useWebSocketAdapter(new CustomIoAdapter(app.getHttpServer()));

  app.enableCors({
    origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
  });

  await app.listen(env.PORT, "0.0.0.0");
}

bootstrap().catch((err) => {
  console.error("[server] bootstrap failed:", err);
  process.exit(1);
});
