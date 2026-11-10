import { readFile } from 'node:fs/promises';
import { pool, withTransaction } from './pool.js';
import { ensureBucket, keys, putObject } from '../services/storage.js';
import { uploadCovers } from './covers.js';
import { uploadAvatars } from './avatars.js';

const MOCK = new URL('../../../frontend/', import.meta.url);
const catalog = JSON.parse(await readFile(new URL('src/mock/data.json', MOCK), 'utf8'));
const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ago = (ms) => new Date(Date.now() - ms);

try {
  await ensureBucket();
  const archive = await readFile(new URL('public/mock/facet-demo-download.zip', MOCK));

  await withTransaction(async (db) => {
    for (const [index, c] of catalog.categories.entries()) {
      await db.query(
        'INSERT INTO categories (slug, name, description, sort_order) VALUES ($1, $2, $3, $4) ON CONFLICT (slug) DO NOTHING',
        [c.slug, c.name, c.description, index],
      );
    }

    for (const s of catalog.sellers) {
      await db.query(
        `INSERT INTO profiles (id, name, store_name, bio, is_seller, created_at)
        VALUES ($1, $2, $2, $3, true, $4) ON CONFLICT (id) DO NOTHING`,
        [s.id, s.name, s.bio, ago(s.joinedAgo)],
      );
    }

    const buyers = [...new Set(catalog.reviews.map((r) => r.author))];
    for (const name of buyers) {
      await db.query('INSERT INTO profiles (id, name) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [`seed_buyer_${slugify(name)}`, name]);
    }
  });

  let created = 0;
  for (const p of catalog.products) {
    const { rows } = await pool.query('SELECT 1 FROM products WHERE id = $1', [p.id]);
    if (rows.length) continue;

    const fileKey = await putObject(keys.file(p.id, p.file.name), archive, 'application/zip');
    await withTransaction(async (db) => {
      await db.query(
        `INSERT INTO products (id, seller_id, category_id, slug, title, tagline, description, features, tags, target_audience,
          seo_title, seo_description, price_cents, discount_percent, status, version, file_key, file_name, file_size,
          sales_count, view_count, rating_avg, rating_count, created_at, updated_at)
        VALUES ($1, $2, (SELECT id FROM categories WHERE slug = $3), $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25)`,
        [p.id, p.sellerId, p.category, p.slug, p.title, p.tagline, p.description, p.features, p.tags, p.targetAudience,
          p.seoTitle, p.seoDescription, p.priceCents, p.discountPercent, p.status, p.version, fileKey, p.file.name, archive.length,
          p.salesCount, p.viewCount, p.rating, p.ratingCount, ago(p.createdAgo), ago(p.updatedAgo)],
      );

      for (const r of catalog.reviews.filter((review) => review.productId === p.id)) {
        await db.query(
          `INSERT INTO reviews (id, product_id, user_id, rating, title, body, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (product_id, user_id) DO NOTHING`,
          [r.id, p.id, `seed_buyer_${slugify(r.author)}`, r.rating, r.title, r.body, ago(r.createdAgo)],
        );
      }
    });
    created++;
  }

  const covers = await uploadCovers(pool);
  const avatars = await uploadAvatars(pool);
  console.log(`✓ Seeded ${created} new products (${catalog.products.length} in catalog), ${covers.uploaded} covers, ${avatars.updated} buyer avatars`);
} catch (err) {
  console.error('✗ Seeding failed:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
