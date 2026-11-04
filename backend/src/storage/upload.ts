import { BadRequestException } from "@nestjs/common";
import { memoryStorage } from "multer";
import type { MulterOptions } from "@nestjs/platform-express/multer/interfaces/multer-options.interface.js";
export const uploadOptions: MulterOptions = {
  storage: memoryStorage(),
  limits: {
    fileSize: 150 * 1024 * 1024,
    files: 8,
    fields: 30,
    fieldSize: 128 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    if (
      (file.fieldname === "thumbnail" || file.fieldname === "screenshots") &&
      ![
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif",
        "image/avif",
      ].includes(file.mimetype)
    )
      return callback(
        new BadRequestException("Images must be PNG, JPG, WebP, GIF or AVIF."),
        false,
      );
    callback(null, true);
  },
};
export interface ProductUploads {
  file?: Express.Multer.File[];
  thumbnail?: Express.Multer.File[];
  screenshots?: Express.Multer.File[];
}
