import { readFileSync } from "node:fs";
import { AppError } from "../utils/errors.js";
import { findRoadmapNode, insertRoadmapNode, listRoadmapNodes } from "../repositories/roadmapRepository.js";

const roadmapInventory = JSON.parse(readFileSync(new URL("../data/roadmapInventory.json", import.meta.url), "utf8"));

export function buildRoadmapTree(rows) {
  const nodes = new Map(rows.map((row) => [row.id, {
    id: row.id,
    parentId: row.parent_id,
    type: row.node_type,
    slug: row.slug,
    title: row.title,
    description: row.description,
    sortOrder: row.sort_order,
    children: [],
  }]));
  const roots = [];

  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : null;
    if (parent) parent.children.push(node);
    else if (!node.parentId) roots.push(node);
  }

  return roots;
}

function addInventoryMetadata(nodes, parentPath = "") {
  return nodes.map((node) => {
    const nodePath = `${parentPath}/${node.slug}`;
    const inventoryNode = findInventoryNode(roadmapInventory.root, nodePath);
    const metadata = {};

    if (inventoryNode?.expectedSkillCount !== undefined) {
      metadata.expectedSkillCount = inventoryNode.expectedSkillCount;
      metadata.suppliedSkillCount = inventoryNode.children.length;
      metadata.missingSkillCount = Math.max(0, inventoryNode.expectedSkillCount - inventoryNode.children.length);
    }
    if (inventoryNode?.inventoryStatus) metadata.inventoryStatus = inventoryNode.inventoryStatus;
    if (inventoryNode?.assessmentInventoryStatus) {
      metadata.assessmentInventoryStatus = inventoryNode.assessmentInventoryStatus;
    }

    return {
      ...node,
      ...metadata,
      children: addInventoryMetadata(node.children, nodePath),
    };
  });
}

function findInventoryNode(root, path) {
  const segments = path.split("/").filter(Boolean);
  let current = root;
  if (current.slug !== segments.shift()) return null;

  for (const segment of segments) {
    current = current.children?.find((node) => node.slug === segment);
    if (!current) return null;
  }
  return current;
}

export async function getPublishedRoadmap() {
  return addInventoryMetadata(buildRoadmapTree(await listRoadmapNodes()));
}

export async function createRoadmapNode(input) {
  const parent = await findRoadmapNode(input.parentId);
  if (!parent || !parent.is_published || !canHaveChild(parent, input.nodeType)) {
    throw new AppError("The selected parent cannot contain this roadmap item.", 400, "INVALID_ROADMAP_PARENT");
  }

  try {
    return await insertRoadmapNode(input);
  } catch (error) {
    if (error.code === "23505") throw new AppError("A roadmap item with this slug already exists under the selected parent.", 409, "ROADMAP_SLUG_EXISTS");
    throw error;
  }
}

function canHaveChild(parent, childType) {
  if (childType === "BRANCH") return parent.node_type === "ROOT";
  if (childType === "DOMAIN") return parent.node_type === "BRANCH" && parent.slug === "learning-domains";
  if (childType === "COMPANY") return parent.node_type === "BRANCH" && parent.slug === "target-companies";
  if (childType === "TOPIC") return ["DOMAIN", "COMPANY", "TOPIC"].includes(parent.node_type);
  return false;
}
