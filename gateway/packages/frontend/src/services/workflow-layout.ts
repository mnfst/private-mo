import {
  WORKFLOW_PORTS,
  type WorkflowDefinition,
  type WorkflowNode,
  type WorkflowRunResult,
} from 'manifest-shared';
import { connectorPath, pointOnConnector } from './workflow-geometry.js';
import type { PortRef } from './workflow-graph.js';

/**
 * Auto-layout for the workflow canvas. Steps are never dragged: columns follow
 * the order of execution (left to right) and rows follow the branches (the
 * "true" / "yes" branch on top), so the picture always reads like the flow.
 */
export const NODE_W = 224;
export const NODE_H = 78;
export const COL_GAP = 100;
export const ROW_GAP = 44;
export const CANVAS_PAD = 44;
export const END_W = 124;
/** The response sits closer to the models than a full column: its connectors carry no label. */
export const END_GAP = 72;
export const END_H = 48;
export const ADD_W = 140;
export const ADD_H = 48;
export const END_ID = '__end__';
/** Where the "+" sits along a connector: past the branch label, before the arrow. */
const INSERT_AT = 0.62;

export type LayoutItemKind = 'node' | 'add' | 'end';

export interface LayoutItem {
  id: string;
  kind: LayoutItemKind;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Open branch an "add" item stands for. */
  parent?: PortRef;
}

export interface LayoutEdge {
  id: string;
  from: string;
  port: string | null;
  to: string;
  /** Branch name shown next to the source (true / false / yes / no). */
  label: string | null;
  kind: 'branch' | 'open' | 'end';
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  path: string;
  mid: { x: number; y: number };
}

export interface WorkflowLayout {
  items: LayoutItem[];
  edges: LayoutEdge[];
  width: number;
  height: number;
}

export function addItemId(at: PortRef): string {
  return `add:${at.nodeId}:${at.port}`;
}

export function edgeId(from: string, port: string | null): string {
  return `${from}:${port ?? 'end'}`;
}

/** Vertical offset of an output handle on its step, from the top of the card. */
export function portOffset(node: WorkflowNode, port: string): number {
  const ports = WORKFLOW_PORTS[node.type];
  if (ports.length < 2) return NODE_H / 2;
  return ports.indexOf(port) === 0 ? Math.round(NODE_H * 0.3) : Math.round(NODE_H * 0.7);
}

interface Grid {
  column: Map<string, number>;
  row: Map<string, number>;
  rows: number;
  leafColumn: number;
}

type NodeMap = Map<string, WorkflowNode>;

/** What a branch leads to: a step, or the placeholder of an open (or broken) branch. */
function childId(nodes: NodeMap, node: WorkflowNode, port: string): string {
  const target = node.outputs[port];
  return target && nodes.has(target) ? target : addItemId({ nodeId: node.id, port });
}

function assignColumns(definition: WorkflowDefinition, nodes: NodeMap): Grid {
  const column = new Map<string, number>();
  const limit = definition.nodes.length + 1;
  const visit = (id: string, depth: number): void => {
    if (depth > limit || (column.get(id) ?? -1) >= depth) return;
    column.set(id, depth);
    const node = nodes.get(id);
    if (!node) return;
    for (const port of WORKFLOW_PORTS[node.type]) visit(childId(nodes, node, port), depth + 1);
  };
  visit(definition.start, 0);
  let leafColumn = 1;
  for (const [id, depth] of column) {
    const node = nodes.get(id);
    if (!node || node.type === 'inference') leafColumn = Math.max(leafColumn, depth);
  }
  // Every model sits in the last column, right before the response.
  for (const node of nodes.values()) {
    if (node.type === 'inference' && column.has(node.id)) column.set(node.id, leafColumn);
  }
  return { column, row: new Map(), rows: 0, leafColumn };
}

/** Rows: leaves take the next free row in branch order; a step sits mid-way across its own leaves. */
function assignRows(definition: WorkflowDefinition, nodes: NodeMap, grid: Grid) {
  const place = (id: string): [number, number] | null => {
    if (grid.row.has(id)) return null;
    const node = nodes.get(id);
    const ports = node ? WORKFLOW_PORTS[node.type] : [];
    if (!node || ports.length === 0) {
      grid.row.set(id, grid.rows);
      grid.rows += 1;
      return [grid.rows - 1, grid.rows - 1];
    }
    grid.row.set(id, -1);
    let range: [number, number] | null = null;
    for (const port of ports) {
      const child = place(childId(nodes, node, port));
      if (!child) continue;
      range = range ? [Math.min(range[0], child[0]), Math.max(range[1], child[1])] : child;
    }
    if (!range) {
      range = [grid.rows, grid.rows];
      grid.rows += 1;
    }
    grid.row.set(id, (range[0] + range[1]) / 2);
    return range;
  };
  place(definition.start);
}

function colX(column: number): number {
  return CANVAS_PAD + column * (NODE_W + COL_GAP);
}

function endX(leafColumn: number): number {
  return colX(leafColumn) + NODE_W + END_GAP;
}

function rowY(row: number, height: number): number {
  return CANVAS_PAD + row * (NODE_H + ROW_GAP) + (NODE_H - height) / 2;
}

function buildItems(definition: WorkflowDefinition, nodes: NodeMap, grid: Grid): LayoutItem[] {
  const items: LayoutItem[] = [];
  const inferenceRows: number[] = [];
  for (const [id, column] of grid.column) {
    const row = grid.row.get(id) ?? 0;
    const node = nodes.get(id);
    if (node) {
      if (node.type === 'inference') inferenceRows.push(row);
      items.push({
        id,
        kind: 'node',
        x: colX(column),
        y: rowY(row, NODE_H),
        width: NODE_W,
        height: NODE_H,
      });
      continue;
    }
    const [, nodeId = '', port = ''] = id.split(':');
    items.push({
      id,
      kind: 'add',
      x: colX(column),
      y: rowY(row, ADD_H),
      width: ADD_W,
      height: ADD_H,
      parent: { nodeId, port },
    });
  }
  const endRow =
    inferenceRows.length > 0
      ? inferenceRows.reduce((sum, row) => sum + row, 0) / inferenceRows.length
      : (grid.row.get(definition.start) ?? 0);
  items.push({
    id: END_ID,
    kind: 'end',
    x: endX(grid.leafColumn),
    y: rowY(endRow, END_H),
    width: END_W,
    height: END_H,
  });
  return items;
}

function buildEdges(
  definition: WorkflowDefinition,
  nodes: NodeMap,
  items: Map<string, LayoutItem>,
): LayoutEdge[] {
  const edges: LayoutEdge[] = [];
  const connect = (
    node: WorkflowNode,
    port: string | null,
    to: string,
    kind: LayoutEdge['kind'],
  ): void => {
    const source = items.get(node.id);
    const target = items.get(to);
    if (!source || !target) return;
    const sx = source.x + source.width;
    const sy = source.y + (port ? portOffset(node, port) : NODE_H / 2);
    const tx = target.x;
    const ty = target.y + target.height / 2;
    edges.push({
      id: edgeId(node.id, port),
      from: node.id,
      port,
      to,
      label: port && node.type !== 'start' ? port : null,
      kind,
      sx,
      sy,
      tx,
      ty,
      path: connectorPath(sx, sy, tx, ty),
      mid: pointOnConnector(sx, sy, tx, ty, INSERT_AT),
    });
  };
  for (const node of definition.nodes) {
    if (node.type === 'inference') connect(node, null, END_ID, 'end');
    for (const port of WORKFLOW_PORTS[node.type]) {
      const to = childId(nodes, node, port);
      connect(node, port, to, nodes.has(to) ? 'branch' : 'open');
    }
  }
  return edges;
}

export function layoutWorkflow(definition: WorkflowDefinition): WorkflowLayout {
  const nodes = new Map(definition.nodes.map((node) => [node.id, node]));
  const grid = assignColumns(definition, nodes);
  assignRows(definition, nodes, grid);
  const items = buildItems(definition, nodes, grid);
  const edges = buildEdges(definition, nodes, new Map(items.map((item) => [item.id, item])));
  const rows = Math.max(grid.rows, 1);
  return {
    items,
    edges,
    width: endX(grid.leafColumn) + END_W + CANVAS_PAD,
    height: CANVAS_PAD * 2 + rows * NODE_H + (rows - 1) * ROW_GAP,
  };
}

export interface WorkflowHighlight {
  nodes: Set<string>;
  edges: Set<string>;
}

/** Steps and branches a run went through, for lighting the path on the canvas. */
export function highlightForRun(result: WorkflowRunResult | null | undefined): WorkflowHighlight {
  const highlight: WorkflowHighlight = { nodes: new Set(), edges: new Set() };
  if (!result) return highlight;
  for (const step of result.steps) {
    highlight.nodes.add(step.nodeId);
    if (step.output) highlight.edges.add(edgeId(step.nodeId, step.output));
  }
  if (result.inferenceNodeId) {
    highlight.edges.add(edgeId(result.inferenceNodeId, null));
    highlight.nodes.add(END_ID);
  }
  return highlight;
}
