import { describe, expect, it } from "@jest/globals";
import type { Product } from "../src/database/entities.js";
import { searchProducts } from "../src/catalog/search.js";

const product = (
  id: string,
  title: string,
  tagline: string,
  description: string,
  tags: string[] = [],
) => ({ id, title, tagline, description, tags }) as Product;

const products = [
  product(
    "1",
    "React Dashboard",
    "Powerful workspace",
    "Build useful templates",
    ["typescript"],
  ),
  product("2", "Vue Starter", "React components", "Dashboard builders", [
    "interface",
  ]),
  product(
    "3",
    "Motion Kit",
    "Creative assets",
    "React design dashboard dashboard",
    ["motion"],
  ),
  product("4", "Icon Pack", "Scalable icons", "Vector icons", ["icons"]),
];

async function ids(query: string) {
  return (await searchProducts(products, query)).map(
    ({ product }) => product.id,
  );
}

describe("catalog search", () => {
  it("matches word forms and combines terms across fields", async () => {
    expect(await ids("building")).toContain("1");
    expect(new Set(await ids("react dashboard"))).toEqual(
      new Set(["1", "2", "3"]),
    );
    expect((await ids("react"))[0]).toBe("1");
  });

  it("matches ordered phrases with repeated words", async () => {
    expect(await ids('"react dashboard"')).toEqual(["1"]);
    expect(await ids('"dashboard dashboard"')).toEqual(["3"]);
    expect(await ids('"dashboard react"')).toEqual([]);
  });

  it("supports OR groups, exclusions, negative-only and malformed queries", async () => {
    expect(new Set(await ids("react -vue OR icons"))).toEqual(
      new Set(["1", "3", "4"]),
    );
    expect(await ids("-react")).toEqual(["4"]);
    expect(await ids('"react dashboard')).toEqual(["1"]);
    expect(await ids("OR icons OR")).toEqual(["4"]);
  });

  it("retains title substring matching", async () => {
    expect(await ids("dash")).toEqual(["1"]);
  });
});
