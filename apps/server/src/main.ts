import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { IoAdapter } from "@nestjs/platform-socket.io";
import { AppModule } from "./app.module";
import { env } from "./env";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    cors: {
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    },
  });

  app.useWebSocketAdapter(new IoAdapter(app));
  app.enableCors({
    origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
  });

  await app.listen(env.PORT, "0.0.0.0");
  console.log(`[server] listening on http://localhost:${env.PORT}`);
  //
}

bootstrap().catch((err) => {
  console.error("[server] bootstrap failed:", err);
  process.exit(1);
});
