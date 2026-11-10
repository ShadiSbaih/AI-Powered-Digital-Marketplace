import type { DataSource, QueryRunner } from "typeorm";

/**
 * Postgres full-text search over products. The expression is shared by queries and the
 * GIN index so the planner can use the index. `alias` prefixes columns inside queries;
 * pass an empty alias for the index definition.
 */
export const searchVector = (alias = ""): string => {
  const column = (name: string) => (alias ? `${alias}.${name}` : name);
  return `(
    setweight(to_tsvector('english', coalesce(${column("title")}, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(${column("tagline")}, '')), 'B') ||
    setweight(to_tsvector('english', tags_to_text(${column("tags")})), 'B') ||
    setweight(to_tsvector('english', coalesce(${column("description")}, '')), 'C')
  )`;
};

/** Statements are idempotent so migrations, db:reset and development sync can all run them. */
export const SEARCH_SUPPORT_SQL: readonly string[] = [
  `CREATE OR REPLACE FUNCTION tags_to_text(TEXT[]) RETURNS TEXT
     LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$ SELECT array_to_string($1, ' ') $$`,
  `CREATE INDEX IF NOT EXISTS products_search_idx ON products USING GIN (${searchVector()})`,
  `CREATE INDEX IF NOT EXISTS products_tags_idx ON products USING GIN (tags)`,
];

export async function installSearchSupport(
  target: DataSource | QueryRunner,
): Promise<void> {
  for (const statement of SEARCH_SUPPORT_SQL) await target.query(statement);
}
