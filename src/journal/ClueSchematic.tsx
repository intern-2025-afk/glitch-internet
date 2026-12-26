import { useMemo, useState } from 'react';
import type { ClueDefinition } from '@/mystery/ClueRegistry';
import { buildClueSchematicGraph } from './clueSchematicGraph';

interface ClueSchematicProps {
  clues: readonly ClueDefinition[];
  discoveredClues: Record<string, number>;
  selectedId: string;
  onSelectClue: (clueId: string) => void;
}

/**
 * Compact forensic schematic showing verified prerequisite & cross-world clue links
 * alongside a toggleable accessible text-matrix alternative.
 */
export function ClueSchematic({
  clues,
  discoveredClues,
  selectedId,
  onSelectClue,
}: ClueSchematicProps) {
  const [expanded, setExpanded] = useState(true);
  const [mode, setMode] = useState<'diagram' | 'matrix'>('diagram');

  const graph = useMemo(() => buildClueSchematicGraph(clues), [clues]);
  const nodeById = useMemo(
    () => new Map(graph.nodes.map((n) => [n.clue.id, n])),
    [graph.nodes],
  );

  const selectedEdges = useMemo(
    () => graph.edges.filter((e) => e.fromId === selectedId || e.toId === selectedId),
    [graph.edges, selectedId],
  );

  return (
    <section className="clue-schematic" aria-label="Clue relationship schematic">
      <div className="clue-schematic__head">
        <div className="clue-schematic__title-group">
          <span className="app-badge app-badge--phosphor">
            RELATIONSHIP SCHEMATIC // {graph.nodes.length} NODES · {graph.edges.length} LINKS
          </span>
        </div>

        <div className="app-toolbar__group">
          {expanded && (
            <button
              type="button"
              className="app-btn notch-toggle"
              aria-pressed={mode === 'matrix'}
              onClick={() => setMode((m) => (m === 'diagram' ? 'matrix' : 'diagram'))}
            >
              {mode === 'diagram' ? 'EDGE MATRIX' : 'DIAGRAM'}
            </button>
          )}
          <button
            type="button"
            className="app-btn"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? 'HIDE MAP' : 'SHOW MAP'}
          </button>
        </div>
      </div>

      {expanded && mode === 'diagram' && (
        <div className="clue-schematic__scroll">
          <div className="clue-schematic__canvas">
            <svg
              className="clue-schematic__svg"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {/* Layer column headers inside backdrop */}
              <line x1="27" y1="6" x2="27" y2="96" className="clue-schematic__guide" />
              <line x1="56" y1="6" x2="56" y2="96" className="clue-schematic__guide" />
              <line x1="80" y1="6" x2="80" y2="96" className="clue-schematic__guide" />

              {graph.edges.map((edge) => {
                const a = nodeById.get(edge.fromId);
                const b = nodeById.get(edge.toId);
                if (!a || !b) return null;
                const touchesSelected = edge.fromId === selectedId || edge.toId === selectedId;
                const bothFound =
                  Boolean(discoveredClues[edge.fromId]) && Boolean(discoveredClues[edge.toId]);
                return (
                  <line
                    key={edge.id}
                    x1={a.xPct}
                    y1={a.yPct}
                    x2={b.xPct}
                    y2={b.yPct}
                    className={[
                      'clue-schematic__edge',
                      edge.kind === 'related' ? 'clue-schematic__edge--related' : '',
                      touchesSelected ? 'clue-schematic__edge--active' : '',
                      bothFound ? 'clue-schematic__edge--discovered' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  />
                );
              })}
            </svg>

            <div className="clue-schematic__col-labels" aria-hidden="true">
              <span style={{ left: '13%' }}>L1 // CORRUPTION</span>
              <span style={{ left: '42%' }}>L2 // PATTERN</span>
              <span style={{ left: '69%' }}>L3 // TRUTH</span>
              <span style={{ left: '89%' }}>OPT</span>
            </div>

            {graph.nodes.map((node) => {
              const found = Boolean(discoveredClues[node.clue.id]);
              const isSelected = node.clue.id === selectedId;
              return (
                <button
                  key={node.clue.id}
                  type="button"
                  style={{ left: `${node.xPct}%`, top: `${node.yPct}%` }}
                  className={[
                    'clue-node',
                    found ? 'clue-node--found' : 'clue-node--sealed',
                    isSelected ? 'clue-node--selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-pressed={isSelected}
                  aria-label={`${node.clue.code} (${node.clue.originWorld}, Layer ${node.clue.layer}): ${
                    found ? node.clue.title : 'CLASSIFIED'
                  }`}
                  title={`${node.clue.code} // ${found ? node.clue.title : 'SEALED'}`}
                  onClick={() => onSelectClue(node.clue.id)}
                >
                  <span className="clue-node__code">{node.clue.code}</span>
                </button>
              );
            })}
          </div>

          <div className="clue-schematic__legend">
            <span>SOLID LINE: PREREQUISITE</span>
            <span>DASHED: CROSS-WORLD</span>
            <span>GREEN: RECOVERED</span>
            <span>DIM: SEALED</span>
          </div>
        </div>
      )}

      {expanded && mode === 'matrix' && (
        <div className="clue-matrix" role="region" aria-label="Accessible clue relationship list">
          <p className="gb-muted">
            ACTIVE NODE LINKS ({selectedEdges.length}): showing verified connections from CLUE_GRAPH.
          </p>
          <ul className="clue-matrix__list">
            {selectedEdges.map((edge) => {
              const fromNode = nodeById.get(edge.fromId)?.clue;
              const toNode = nodeById.get(edge.toId)?.clue;
              if (!fromNode || !toNode) return null;
              const target = edge.fromId === selectedId ? toNode : fromNode;
              const targetFound = Boolean(discoveredClues[target.id]);
              return (
                <li key={edge.id} className="clue-matrix__item">
                  <span className="app-badge">
                    {edge.kind === 'prereq' ? 'PREREQ' : 'CROSS-WORLD'}
                  </span>
                  <span className="clue-matrix__expr">
                    {fromNode.code} -&gt; {toNode.code} ({targetFound ? target.title : 'CLASSIFIED'})
                  </span>
                  <button
                    type="button"
                    className="app-btn"
                    onClick={() => onSelectClue(target.id)}
                  >
                    INSPECT {target.code}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
