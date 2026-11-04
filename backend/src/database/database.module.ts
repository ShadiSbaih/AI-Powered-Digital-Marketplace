import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { entities, NeonUser } from "./entities.js";

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: "postgres" as const,
        url: config.getOrThrow<string>("DATABASE_URL"),
        schema: "public",
        entities: [...entities, NeonUser],
        synchronize: config.get<string>("NODE_ENV") !== "production",
        retryAttempts: 1,
        extra: { max: 10 },
      }),
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
