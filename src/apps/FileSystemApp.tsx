import { useState } from 'react';
import './DesktopApps.css';

interface FsNode {
  name: string;
  kind: 'dir' | 'file';
  size: string;
  corrupted?: boolean;
  children?: readonly FsNode[];
  content?: string;
}

const ROOT_FS: readonly FsNode[] = [
  {
    name: 'sectors',
    kind: 'dir',
    size: '3 ITEMS',
    children: [
      {
        name: 'sector_04.map',
        kind: 'file',
        size: '4.1 KB',
        content:
          'SECTOR_04 // TOPOLOGY\n[00] glitch://sector-04/vault -> LOCKED (NO HANDSHAKE)\n[01] glitch://sector-04/relay -> PACKET ECHO\n[02] ▒▒▒▒/null -> DO NOT INDEX',
      },
      {
        name: 'mirror_07.lnk',
        kind: 'file',
        size: '0.8 KB',
        content:
          'TARGET: glitch://mirror-07\nNOTE: Reflection lag exceeds 900ms. Do not trust identical timestamps.',
      },
      {
        name: '▓▒░_index.bak',
        kind: 'file',
        size: '?? KB',
        corrupted: true,
        content:
          '[CHECKSUM ERROR: PARTIAL READ]\n0x00F4: 47 4C 49 54 43 48 00 00\n...someone indexed a host that never existed...\n...sector boundaries dissolved after 1997-11-04...',
      },
    ],
  },
  {
    name: 'logs',
    kind: 'dir',
    size: '2 ITEMS',
    children: [
      {
        name: 'last_ping_1997.log',
        kind: 'file',
        size: '1.9 KB',
        content:
          '1997-11-04 03:14:09Z  PING port-00.local -> 1420ms\n1997-11-04 03:14:11Z  REPLY FROM UNALLOCATED BLOCK\n1997-11-04 03:14:12Z  [SESSION SEALED]',
      },
      {
        name: 'orphan_hosts.lst',
        kind: 'file',
        size: '2.4 KB',
        content:
          'glitch://port-00/echo\nglitch://archive/zero\nglitch://dead-cdn/09\n[STATUS: ALL HOSTS UNREACHABLE IN CURRENT PHASE]',
      },
    ],
  },
  {
    name: 'quarantine',
    kind: 'dir',
    size: '1 ITEM',
    corrupted: true,
    children: [
      {
        name: 'echo_loop.dmp',
        kind: 'file',
        size: '12.0 KB',
        corrupted: true,
        content:
          '[QUARANTINE DUMP]\nWARNING: Recursive redirect detected.\n> WHO OPENED PORT 00?\n> WHO OPENED PORT 00?\n> [TRUNCATED BY WATCHDOG]',
      },
    ],
  },
  {
    name: 'README_DO_NOT_OPEN.txt',
    kind: 'file',
    size: '0.6 KB',
    content:
      'If you booted this terminal, the gateway already logged your local session.\nInspect RECOVERED_NOTES.TXT before attempting to resolve unindexed hosts.',
  },
  {
    name: 'port_00.manifest',
    kind: 'file',
    size: '1.1 KB',
    content:
      'PROTOCOL: GLITCH v0.9.4-ARC\nPORT: 00\nSTATE: SUB-SURFACE LISTENING\nNOTICE: Conventional browsers refuse this header.',
  },
];

function resolveDir(path: readonly string[]): readonly FsNode[] {
  let current: readonly FsNode[] = ROOT_FS;
  for (const segment of path) {
    const dir = current.find((item) => item.kind === 'dir' && item.name === segment);
    if (!dir?.children) return ROOT_FS;
    current = dir.children;
  }
  return current;
}

export function FileSystemApp() {
  const [cwd, setCwd] = useState<string[]>([]);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [openFile, setOpenFile] = useState<FsNode | null>(null);

  const items = resolveDir(cwd);

  const handleOpenNode = (node: FsNode) => {
    if (node.kind === 'dir') {
      setCwd((prev) => [...prev, node.name]);
      setSelectedName(null);
      setOpenFile(null);
      return;
    }
    setOpenFile(node);
  };

  const handleUp = () => {
    if (cwd.length === 0) return;
    setCwd((prev) => prev.slice(0, -1));
    setSelectedName(null);
    setOpenFile(null);
  };

  return (
    <div className="app-pane">
      <div className="app-toolbar">
        <div className="app-toolbar__group">
          <button type="button" className="app-btn" onClick={handleUp} disabled={cwd.length === 0}>
            .. UP
          </button>
          <span className="app-badge">/{cwd.join('/')}</span>
        </div>
        <span className="app-badge app-badge--phosphor">VOL: LOCAL_00</span>
      </div>

      <div className="fs-list" role="listbox" aria-label="Virtual filesystem entries">
        {items.map((node) => {
          const isSelected = selectedName === node.name;
          return (
            <button
              key={node.name}
              type="button"
              role="option"
              aria-selected={isSelected}
              className={`fs-row ${isSelected ? 'fs-row--selected' : ''}`}
              onClick={() => setSelectedName(node.name)}
              onDoubleClick={() => handleOpenNode(node)}
            >
              <span className={`fs-row__type ${node.corrupted ? 'fs-row__type--corrupt' : ''}`}>
                {node.kind === 'dir' ? '[DIR]' : node.corrupted ? '[ERR]' : '[FIL]'}
              </span>
              <span>{node.name}</span>
              <span className="fs-row__meta">{node.size}</span>
            </button>
          );
        })}
      </div>

      {openFile && (
        <div className="fs-preview">
          <div className="app-toolbar">
            <span className={`app-badge ${openFile.corrupted ? 'app-badge--error' : 'app-badge--phosphor'}`}>
              {openFile.name}
            </span>
            <button type="button" className="app-btn" onClick={() => setOpenFile(null)}>
              CLOSE FILE
            </button>
          </div>
          <pre className="fs-preview__body">{openFile.content}</pre>
        </div>
      )}
    </div>
  );
}

