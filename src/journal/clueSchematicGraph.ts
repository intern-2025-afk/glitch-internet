import type { ClueDefinition } from '@/mystery/ClueRegistry';

export interface SchematicNode {
  clue: ClueDefinition;
  column: 0 | 1 | 2 | 3;
  xPct: number;
  yPct: number;
}

export interface SchematicEdge {
  id: string;
  fromId: string;
  toId: string;
  kind: 'prereq' | 'related';
}

export interface ClueSchematicGraph {
  nodes: readonly SchematicNode[];
  edges: readonly SchematicEdge[];
}

const COLUMN_X: Record<0 | 1 | 2 | 3, number> = {
  0: 13,
  1: 42,
  2: 69,
  3: 89,
};

/**
 * Computes deterministic layer-column node coordinates and derives edges
 * exclusively from existing `prerequisites` and `relatedClues` arrays.
 */
export function buildClueSchematicGraph(clues: readonly ClueDefinition[]): ClueSchematicGraph {
  const byCol: Record<0 | 1 | 2 | 3, ClueDefinition[]> = { 0: [], 1: [], 2: [], 3: [] };
  const clueMap = new Map<string, ClueDefinition>();

  for (const clue of clues) {
    clueMap.set(clue.id, clue);
    const col: 0 | 1 | 2 | 3 = clue.optional
      ? 3
      : clue.layer === 1
        ? 0
        : clue.layer === 2
          ? 1
          : 2;
    byCol[col].push(clue);
  }

  const nodes: SchematicNode[] = [];
  ([0, 1, 2, 3] as const).forEach((col) => {
    const bucket = byCol[col];
    bucket.forEach((clue, idx) => {
      const yPct =
        bucket.length === 1
          ? 52
          : 16 + (idx / Math.max(1, bucket.length - 1)) * 70;
      nodes.push({
        clue,
        column: col,
        xPct: COLUMN_X[col],
        yPct,
      });
    });
  });

  const edges: SchematicEdge[] = [];
  const edgePairKeys = new Set<string>();

  for (const clue of clues) {
    for (const preId of clue.prerequisites) {
      if (!clueMap.has(preId)) continue;
      const key = [preId, clue.id].sort().join('--');
      edgePairKeys.add(key);
      edges.push({
        id: `pre:${preId}->${clue.id}`,
        fromId: preId,
        toId: clue.id,
        kind: 'prereq',
      });
    }
  }

  for (const clue of clues) {
    for (const relId of clue.relatedClues) {
      if (!clueMap.has(relId) || relId === clue.id) continue;
      const key = [clue.id, relId].sort().join('--');
      if (edgePairKeys.has(key)) continue;
      edgePairKeys.add(key);
      edges.push({
        id: `rel:${key}`,
        fromId: clue.id,
        toId: relId,
        kind: 'related',
      });
    }
  }

  return { nodes, edges };
}

