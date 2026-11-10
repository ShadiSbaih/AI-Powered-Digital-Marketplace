import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from "@nestjs/common";
import type { Response } from "express";
import { MulterError } from "multer";
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);
  catch(error: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    if (error instanceof HttpException) {
      const body = error.getResponse();
      const detail =
        typeof body === "string"
          ? { message: body }
          : (body as {
              message?: string | string[];
              error?: string;
              ownedIds?: string[];
            });
      const message = Array.isArray(detail.message)
        ? detail.message.join("; ")
        : (detail.message ?? detail.error ?? error.message);
      res.status(error.getStatus()).json({
        error: message,
        ...(detail.ownedIds ? { ownedIds: detail.ownedIds } : {}),
      });
      return;
    }
    if (error instanceof MulterError) {
      res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
        error:
          error.code === "LIMIT_FILE_SIZE"
            ? "Files must be 150 MB or smaller."
            : error.message,
      });
      return;
    }
    this.logger.error(error instanceof Error ? error.stack : String(error));
    res.status(500).json({
      error: "Something went wrong on our side. Try again in a moment.",
    });
  }
}
