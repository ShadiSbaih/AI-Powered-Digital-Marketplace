import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";

import { DataSource } from "typeorm";
import { Category } from "./database/entities.js";
@Controller("health")
export class HealthController {
  constructor(private readonly source: DataSource) {}
  @Get() async health() {
    try {
      await this.source.getRepository(Category).count();
      return { ok: true };
    } catch {
      throw new ServiceUnavailableException("Database is unavailable.");
    }
  }
}
