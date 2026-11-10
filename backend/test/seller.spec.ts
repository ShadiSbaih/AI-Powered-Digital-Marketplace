import { describe, expect, it, jest } from "@jest/globals";
import { SellerService } from "../src/seller/seller.service.js";
import { SellerRepository } from "../src/seller/seller.repository.js";
import { StorageService } from "../src/storage/storage.service.js";
describe("seller upload consistency", () => {
  it("removes uploaded objects when the product insert fails", async () => {
    const repository = {
      slugExists: jest.fn<() => Promise<boolean>>().mockResolvedValue(false),
      category: jest.fn<() => Promise<null>>().mockResolvedValue(null),
      insert: jest
        .fn<() => Promise<void>>()
        .mockRejectedValue(new Error("database failed")),
    };
    const storage = {
      putObject: jest
        .fn<StorageService["putObject"]>()
        .mockImplementation(async (key) => key),
      deleteObjects: jest
        .fn<StorageService["deleteObjects"]>()
        .mockResolvedValue(undefined),
    };
    const service = new SellerService(
      repository as unknown as SellerRepository,
      storage as unknown as StorageService,
    );
    const file = {
      originalname: "source.zip",
      buffer: Buffer.from("zip"),
      mimetype: "application/zip",
      size: 3,
    } as Express.Multer.File;
    await expect(
      service.create(
        "seller",
        { title: "A useful kit", priceCents: 1000 },
        { file: [file] },
      ),
    ).rejects.toThrow("database failed");
    expect(storage.deleteObjects).toHaveBeenCalledTimes(1);
    expect(
      storage.deleteObjects.mock.calls[0][0][0]?.startsWith("files/"),
    ).toBe(true);
  });
  it("rejects publishing without a deliverable before storing anything", async () => {
    const service = new SellerService(
      {} as SellerRepository,
      {} as StorageService,
    );
    await expect(
      service.create("seller", {
        title: "A useful kit",
        priceCents: 1000,
        status: "published",
      }),
    ).rejects.toThrow("product file");
  });
});
