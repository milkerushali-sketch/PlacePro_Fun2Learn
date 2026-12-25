import { readFileSync } from "node:fs";
import { pool } from "../src/database/client.js";

const inventory = JSON.parse(readFileSync(new URL("../src/data/roadmapInventory.json", import.meta.url), "utf8"));

if (!pool) {
  throw new Error("DATABASE_URL must be configured before seeding the roadmap inventory.");
}

async function seedNode(client, node, parentId = null) {
  const slugs = [node.slug, ...(node.legacySlugs || [])];
  const existing = await client.query(
    `SELECT id
       FROM roadmap_nodes
      WHERE parent_id IS NOT DISTINCT FROM $1 AND slug = ANY($2::varchar[])
      ORDER BY CASE WHEN slug = $3 THEN 0 ELSE 1 END
      LIMIT 1`,
    [parentId, slugs, node.slug],
  );
  let id;

  if (existing.rows[0]) {
    id = existing.rows[0].id;
    await client.query(
      `UPDATE roadmap_nodes
          SET node_type = $2, slug = $3, title = $4, sort_order = $5, updated_at = NOW()
        WHERE id = $1`,
      [id, node.type, node.slug, node.title, node.sortOrder],
    );
  } else {
    const inserted = await client.query(
      `INSERT INTO roadmap_nodes (parent_id, node_type, slug, title, sort_order, is_published)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING id`,
      [parentId, node.type, node.slug, node.title, node.sortOrder],
    );
    id = inserted.rows[0].id;
  }

  for (const child of node.children || []) {
    await seedNode(client, child, id);
  }
}

const client = await pool.connect();
try {
  await client.query("BEGIN");
  await seedNode(client, inventory.root);
  await client.query("COMMIT");
  console.log("Roadmap inventory synchronized.");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
