import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { NeonUser } from "../database/entities.js";
export interface IdentityProfile {
  email: string | null;
  name: string | null;
  image: string | null;
}
@Injectable()
export class IdentityProfileRepository {
  constructor(private readonly source: DataSource) {}
  async find(id: string): Promise<IdentityProfile | undefined> {
    try {
      return (
        (await this.source.getRepository(NeonUser).findOneBy({ id })) ??
        undefined
      );
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "driverError" in error
      ) {
        const driverError = error.driverError as { code?: string };
        if (driverError.code === "42P01" || driverError.code === "3F000")
          return undefined;
      }
      throw error;
    }
  }
}
