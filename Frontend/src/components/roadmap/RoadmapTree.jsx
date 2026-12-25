import { useMemo, useState } from "react";
import Icon from "../common/Icon.jsx";
import {
  findPracticeSummaryForNode,
  flattenNodes,
  formatNodeType,
  getDomainIcon,
} from "./roadmapMeta.js";

function filterNodes(nodes, query) {
  if (!query) return nodes;
  return nodes.flatMap((node) => {
    const matchesNode = `${node.title} ${node.description || ""}`.toLocaleLowerCase().includes(query);
    const children = filterNodes(node.children || [], query);
    if (!matchesNode && children.length === 0) return [];
    return [{ ...node, children: matchesNode ? node.children : children }];
  });
}

function RoadmapTreeNode({
  node,
  expanded,
  onToggle,
  selectedId,
  onSelect,
  progressByNode,
  practiceTopicsByNodeId,
  practiceTopicsBySlug,
  forceExpanded,
  depth,
}) {
  const hasChildren = (node.children?.length || 0) > 0;
  const isExpanded = forceExpanded || expanded.has(node.id);
  const isSelected = selectedId === node.id;
  const progress = progressByNode.get(node.id);
  const practiceInfo = findPracticeSummaryForNode(node, practiceTopicsByNodeId, practiceTopicsBySlug);

  return (
    <div className="rm-tree-node" role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined} aria-selected={isSelected}>
      <div className={`rm-tree-row${isSelected ? " is-selected" : ""}`}>
        {hasChildren ? (
          <button
            type="button"
            className="rm-tree-toggle"
            aria-label={`${isExpanded ? "Collapse" : "Expand"} ${node.title}`}
            aria-expanded={isExpanded}
            onClick={(event) => {
              event.stopPropagation();
              onToggle(node.id);
            }}
          >
            <Icon name={isExpanded ? "chevronDown" : "chevronRight"} size={15} />
          </button>
        ) : (
          <span className="rm-tree-toggle-spacer" aria-hidden="true" />
        )}

        <button
          type="button"
          className="rm-tree-select"
          aria-current={isSelected ? "true" : undefined}
          onClick={() => onSelect(node)}
        >
          <span className={`rm-tree-icon rm-tree-icon-${node.type.toLowerCase()}`} aria-hidden="true">
            <Icon name={getDomainIcon(node.slug, node.type)} size={depth === 0 ? 16 : 15} />
          </span>

          <span className="rm-tree-copy">
            <span className="rm-tree-title">{node.title}</span>
            <span className="rm-tree-meta">
              {formatNodeType(node.type, node.slug)}
              {hasChildren && ` · ${node.children.length} ${node.children.length === 1 ? "item" : "items"}`}
              {practiceInfo && ` · ${practiceInfo.lessonCount} ${practiceInfo.lessonCount === 1 ? "lesson" : "lessons"}`}
            </span>
          </span>

          <span className="rm-tree-badges">
            {progress && (
              <span className="status-badge status-badge-success">
                {progress.status === "COMPLETED" ? "Completed" : "In progress"}
              </span>
            )}
            {practiceInfo && (
              <span className="status-badge status-badge-blue">Available</span>
            )}
          </span>
        </button>
      </div>

      {hasChildren && isExpanded && (
        <div className="rm-tree-children" role="group" aria-label={`${node.title} items`}>
          {node.children.map((child) => (
            <RoadmapTreeNode
              key={child.id}
              node={child}
              expanded={expanded}
              onToggle={onToggle}
              selectedId={selectedId}
              onSelect={onSelect}
              progressByNode={progressByNode}
              practiceTopicsByNodeId={practiceTopicsByNodeId}
              practiceTopicsBySlug={practiceTopicsBySlug}
              forceExpanded={forceExpanded}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function RoadmapTree({
  nodes,
  selectedId,
  onSelect,
  progressByNode = new Map(),
  practiceTopicsByNodeId = new Map(),
  practiceTopicsBySlug = new Map(),
  searchText = "",
}) {
  // All branches strictly start collapsed until the student expands them.
  const [expanded, setExpanded] = useState(() => new Set());
  const normalizedQuery = searchText.trim().toLocaleLowerCase();
  const searchActive = normalizedQuery.length > 0;
  const visibleNodes = useMemo(() => filterNodes(nodes, normalizedQuery), [nodes, normalizedQuery]);

  function toggleNode(id) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (searchActive && visibleNodes.length === 0) {
    return (
      <div className="rm-tree-empty">
        <Icon name="search" size={18} />
        <p>No topics match &ldquo;{searchText.trim()}&rdquo;.</p>
      </div>
    );
  }

  return (
    <div className="rm-tree" role="tree" aria-label="Topic hierarchy">
      {visibleNodes.map((node) => (
        <RoadmapTreeNode
          key={node.id}
          node={node}
          expanded={expanded}
          onToggle={toggleNode}
          selectedId={selectedId}
          onSelect={onSelect}
          progressByNode={progressByNode}
          practiceTopicsByNodeId={practiceTopicsByNodeId}
          practiceTopicsBySlug={practiceTopicsBySlug}
          forceExpanded={searchActive}
          depth={0}
        />
      ))}
    </div>
  );
}

export { flattenNodes };
