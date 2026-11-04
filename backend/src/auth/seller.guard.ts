import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { DataSource } from "typeorm";
import { Profile } from "../database/entities.js";
import type { AuthRequest } from "../common/auth-user.js";
@Injectable()
export class SellerGuard implements CanActivate {
  constructor(private readonly source: DataSource) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const user = context.switchToHttp().getRequest<AuthRequest>().user;
    if (
      !user ||
      !(await this.source
        .getRepository(Profile)
        .existsBy({ id: user.id, is_seller: true }))
    )
      throw new ForbiddenException("Open your seller studio first.");
    return true;
  }
}
