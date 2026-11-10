import {
  Injectable,
  Module,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectDataSource, TypeOrmModule } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { entities, NeonUser } from "./entities.js";
import { syncSchema } from "./data-source.js";

/**
 * Entity-driven synchronization is opt-in (DB_SYNCHRONIZE=true) and refused in production.
 * Deployed databases use `npm run db:migrate`.
 */
@Injectable()
class SchemaBootstrap implements OnApplicationBootstrap {
  constructor(
    private readonly config: ConfigService,
    @InjectDataSource() private readonly source: DataSource,
  ) {}
  async onApplicationBootstrap(): Promise<void> {
    if (
      this.config.get<string>("DB_SYNCHRONIZE") === "true" &&
      this.config.get<string>("NODE_ENV") !== "production"
    )
      await syncSchema(this.source);
  }
}

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: "postgres" as const,
        url: config.getOrThrow<string>("DATABASE_URL"),
        schema: "public",
        entities: [...entities, NeonUser],
        synchronize: false,
        retryAttempts: 1,
        extra: { max: 10 },
      }),
    }),
  ],
  providers: [SchemaBootstrap],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
