import { components, create, insertMultiple, search } from "@orama/orama";
import type { Product } from "../database/entities.js";

interface SearchPart {
  value: string;
  excluded: boolean;
  phrase: boolean;
}

function parseQuery(query: string): SearchPart[][] {
  const groups: SearchPart[][] = [[]];
  let index = 0;
  while (index < query.length) {
    while (index < query.length && !query[index].trim()) index++;
    if (index >= query.length) break;
    const excluded = query[index] === "-";
    if (excluded) index++;
    const phrase = query[index] === '"';
    if (phrase) index++;
    let value = "";
    while (index < query.length) {
      const character = query[index];
      if (phrase ? character === '"' : !character.trim()) break;
      value += character;
      index++;
    }
    if (phrase && query[index] === '"') index++;
    if (!value) continue;
    if (!phrase && !excluded && value.toUpperCase() === "OR") {
      if (groups[groups.length - 1].length) groups.push([]);
    } else {
      groups[groups.length - 1].push({ value, excluded, phrase });
    }
  }
  return groups.filter((group) => group.length);
}

export async function searchProducts<T extends Product>(
  products: T[],
  query: string,
): Promise<{ product: T; score: number }[]> {
  if (!products.length) return [];
  const tokenizer = components.tokenizer.createTokenizer({
    language: "english",
    stemming: true,
    allowDuplicates: true,
    stopWords: false,
  });
  const groups = parseQuery(query)
    .map((group) =>
      group
        .map((part) => ({ ...part, tokens: tokenizer.tokenize(part.value) }))
        .filter((part) => part.tokens.length),
    )
    .filter((group) => group.length);
  const index = create({
    schema: {
      title: "string",
      tagline: "string",
      tags: "string",
      description: "string",
    },
    components: { tokenizer },
  });
  await insertMultiple(
    index,
    products.map((product) => ({
      id: product.id,
      title: product.title,
      tagline: product.tagline ?? "",
      tags: product.tags.join(" "),
      description: product.description ?? "",
    })),
  );
  const positiveTerms = groups
    .flatMap((group) =>
      group.filter((part) => !part.excluded).map((part) => part.value),
    )
    .join(" ");
  const scores = new Map<string, number>();
  if (positiveTerms) {
    const results = await search(index, {
      term: positiveTerms,
      properties: ["title", "tagline", "tags", "description"],
      boost: { title: 10, tagline: 4, tags: 4, description: 2 },
      threshold: 1,
      exact: false,
      tolerance: 0,
      limit: products.length,
    });
    for (const hit of results.hits) scores.set(hit.id, hit.score);
  }
  const substring = query.trim().toLowerCase();
  return products.flatMap((product) => {
    const fields = [
      product.title,
      product.tagline ?? "",
      product.tags.join(" "),
      product.description ?? "",
    ].map((field) => tokenizer.tokenize(field));
    const matches = groups.some((group) =>
      group.every((part) => {
        const found = part.phrase
          ? fields.some((field) =>
              field.some((_, start) =>
                part.tokens.every(
                  (token, offset) => field[start + offset] === token,
                ),
              ),
            )
          : part.tokens.every((token) =>
              fields.some((field) => field.includes(token)),
            );
        return part.excluded ? !found : found;
      }),
    );
    return matches ||
      (substring && product.title.toLowerCase().includes(substring))
      ? [{ product, score: scores.get(product.id) ?? 0 }]
      : [];
  });
}
