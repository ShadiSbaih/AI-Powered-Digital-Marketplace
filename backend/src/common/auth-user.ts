import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
export interface AuthUser {
  id: string;
  email?: string;
}
export interface AuthRequest extends Request {
  user?: AuthUser;
}
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser =>
    context.switchToHttp().getRequest<AuthRequest>().user!,
);
