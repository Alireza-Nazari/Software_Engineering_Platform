/**
 * Architecture styles as data: components, source-code dependencies, and the numbered runtime
 * flow of one request ("place an order"). Used to contrast layered, Clean, hexagonal and CQRS.
 * Rule used by the checker: A may import B only if the diagram has a dependency path A → B.
 * Owner: lab-sys.
 */

export type StyleId = 'layered' | 'clean' | 'hexagonal' | 'cqrs';
export type Kind = 'service' | 'store' | 'external' | 'port' | 'core';

export interface ANode {
  id: string;
  label: string;
  sub?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: Kind;
}

export interface Region {
  label: string;
  /** Rectangle, or a polygon when `points` is set. */
  x: number;
  y: number;
  w: number;
  h: number;
  points?: string;
  tone: 0 | 1 | 2 | 3;
}

export interface FlowStep {
  from: string;
  to: string;
  label: string;
  explain: string;
  async?: boolean;
}

export interface Style {
  id: StyleId;
  title: string;
  idea: string;
  regions: Region[];
  nodes: ANode[];
  /** [from, to]: `from` depends on (imports) `to` at compile time. */
  deps: [string, string][];
  flow: FlowStep[];
  tradeoffs: { pro: string[]; con: string[] };
}

const n = (id: string, label: string, x: number, y: number, kind: Kind = 'service', sub?: string, w = 132, h = 40): ANode => ({ id, label, sub, x, y, w, h, kind });

export const STYLES: Style[] = [
  {
    id: 'layered',
    title: 'Layered (n-tier)',
    idea: 'Code is stacked in horizontal layers and each layer calls only the one below it. Simple and familiar, but the business logic ends up depending on the database layer.',
    regions: [
      { label: 'Presentation', x: 10, y: 10, w: 580, h: 72, tone: 0 },
      { label: 'Business logic', x: 10, y: 92, w: 580, h: 72, tone: 1 },
      { label: 'Data access', x: 10, y: 174, w: 580, h: 72, tone: 2 },
      { label: 'Database', x: 10, y: 256, w: 580, h: 84, tone: 3 },
    ],
    nodes: [n('ctrl', 'OrderController', 300, 50, 'service', 'HTTP'), n('svc', 'OrderService', 300, 132, 'core', 'rules + workflow'), n('repo', 'OrderRepository', 300, 214, 'service', 'SQL / ORM'), n('db', 'Orders DB', 300, 302, 'store')],
    deps: [
      ['ctrl', 'svc'],
      ['svc', 'repo'],
      ['repo', 'db'],
    ],
    flow: [
      { from: 'ctrl', to: 'svc', label: 'place(order)', explain: 'The controller parses the HTTP request and calls the service layer.' },
      { from: 'svc', to: 'repo', label: 'save(order)', explain: 'The service applies the business rules, then calls the repository directly. It imports the data-access class, so the rules cannot be tested without it.' },
      { from: 'repo', to: 'db', label: 'INSERT', explain: 'The repository turns the order into SQL. A schema change can ripple upward into the service.' },
      { from: 'svc', to: 'ctrl', label: 'order id', explain: 'The result travels back up the stack and the controller returns 201 Created.' },
    ],
    tradeoffs: { pro: ['Easy to learn and navigate', 'Fits simple CRUD apps well'], con: ['Business logic depends on persistence', 'Layers tend to leak (controllers calling repositories)'] },
  },
  {
    id: 'clean',
    title: 'Clean / Onion',
    idea: 'Concentric circles with the Dependency Rule: source code dependencies point only inward. Entities and use cases know nothing about the web or the database; outer layers implement interfaces the inner layers define.',
    regions: [
      { label: 'Frameworks and drivers', x: 10, y: 10, w: 580, h: 330, tone: 3 },
      { label: 'Interface adapters', x: 40, y: 50, w: 520, h: 250, tone: 2 },
      { label: 'Use cases', x: 90, y: 100, w: 420, h: 150, tone: 1 },
      { label: 'Entities', x: 230, y: 150, w: 140, h: 82, tone: 0 },
    ],
    nodes: [
      n('web', 'Web framework', 240, 30, 'external', undefined, 132, 30),
      n('ctrl', 'OrderController', 240, 76, 'service', undefined, 132, 32),
      n('uc', 'PlaceOrder', 160, 182, 'core', 'use case', 120, 40),
      n('ent', 'Order', 300, 196, 'core', 'entity', 100, 36),
      n('gw', 'OrderGateway', 440, 182, 'port', 'interface', 116, 40),
      n('sqlgw', 'SqlOrderGateway', 450, 76, 'service', 'adapter', 132, 32),
      n('db', 'Database', 488, 30, 'store', undefined, 120, 30),
    ],
    deps: [
      ['web', 'ctrl'],
      ['ctrl', 'uc'],
      ['uc', 'ent'],
      ['uc', 'gw'],
      ['sqlgw', 'gw'],
      ['sqlgw', 'db'],
    ],
    flow: [
      { from: 'web', to: 'ctrl', label: 'route', explain: 'The framework routes POST /orders to a controller in the adapters ring.' },
      { from: 'ctrl', to: 'uc', label: 'execute(input)', explain: 'The controller converts HTTP data into a plain input object and calls the use case.' },
      { from: 'uc', to: 'ent', label: 'Order.create()', explain: 'Business rules live in the entity: totals, invariants, state changes.' },
      { from: 'uc', to: 'gw', label: 'save(order)', explain: 'The use case calls an interface it owns. It does not know which database is behind it.' },
      { from: 'gw', to: 'sqlgw', label: 'implemented by', explain: 'At runtime the call lands in an adapter that implements the interface: the control flow goes outward while the source dependency (adapter → interface) points inward. This is dependency inversion.' },
      { from: 'sqlgw', to: 'db', label: 'INSERT', explain: 'Only the outermost ring knows SQL. Swap it for an in-memory gateway in tests.' },
    ],
    tradeoffs: { pro: ['Core logic testable without web or DB', 'Frameworks become replaceable details'], con: ['More interfaces and mapping code', 'Overkill for thin CRUD services'] },
  },
  {
    id: 'hexagonal',
    title: 'Hexagonal (ports and adapters)',
    idea: 'The application core sits inside a hexagon and talks to the world only through ports (interfaces). Driving adapters (HTTP, CLI, tests) call in; driven adapters (database, payment provider) are called out to.',
    regions: [{ label: 'Application core', x: 160, y: 40, w: 280, h: 260, points: '230,40 370,40 440,170 370,300 230,300 160,170', tone: 1 }],
    nodes: [
      n('rest', 'REST adapter', 70, 90, 'service', 'driving'),
      n('cli', 'CLI adapter', 70, 170, 'service', 'driving'),
      n('test', 'Test harness', 70, 250, 'external', 'driving'),
      n('in', 'PlaceOrder', 245, 170, 'port', 'input port', 104, 40),
      n('core', 'Order logic', 300, 104, 'core', 'domain', 110, 36),
      n('outRepo', 'OrderStore', 355, 170, 'port', 'output port', 104, 40),
      n('outPay', 'Payments', 300, 246, 'port', 'output port', 104, 40),
      n('pg', 'SQL adapter', 530, 120, 'service', 'driven', 120, 40),
      n('pay', 'Payment adapter', 530, 246, 'service', 'driven', 120, 40),
    ],
    deps: [
      ['rest', 'in'],
      ['cli', 'in'],
      ['test', 'in'],
      ['in', 'core'],
      ['core', 'outRepo'],
      ['core', 'outPay'],
      ['pg', 'outRepo'],
      ['pay', 'outPay'],
    ],
    flow: [
      { from: 'rest', to: 'in', label: 'placeOrder()', explain: 'A driving adapter translates HTTP into a call on an input port. A CLI or a test would call the very same port.' },
      { from: 'in', to: 'core', label: 'apply rules', explain: 'The core validates and builds the order. It has no idea whether HTTP or a test called it.' },
      { from: 'core', to: 'outPay', label: 'charge()', explain: 'To take payment the core calls an output port, an interface it defines itself.' },
      { from: 'outPay', to: 'pay', label: 'implemented by', explain: 'The payment adapter implements that port and talks to the external provider. Replace it with a fake in tests.' },
      { from: 'core', to: 'outRepo', label: 'save()', explain: 'Persistence goes through another output port.' },
      { from: 'outRepo', to: 'pg', label: 'implemented by', explain: 'The SQL adapter implements the port. Adapters depend on the core; the core never depends on an adapter.' },
    ],
    tradeoffs: { pro: ['Symmetric: every external actor is an adapter', 'Easy to test the core in isolation'], con: ['Port and adapter boilerplate', 'Requires discipline to keep the core free of framework types'] },
  },
  {
    id: 'cqrs',
    title: 'CQRS',
    idea: 'Command Query Responsibility Segregation: writes go through a command model that enforces rules; reads come from a separate model shaped for queries, updated from events. Reads scale independently but may lag behind writes.',
    regions: [
      { label: 'Command side (writes)', x: 10, y: 60, w: 285, h: 280, tone: 1 },
      { label: 'Query side (reads)', x: 305, y: 60, w: 285, h: 280, tone: 2 },
    ],
    nodes: [
      n('api', 'API', 300, 28, 'external', undefined, 110, 30),
      n('cmd', 'PlaceOrderHandler', 150, 110, 'core', 'command'),
      n('wm', 'Order aggregate', 150, 190, 'core', 'write model'),
      n('wdb', 'Write store', 150, 270, 'store', 'normalized'),
      n('bus', 'Event stream', 300, 230, 'external', 'OrderPlaced', 116, 40),
      n('proj', 'Projector', 450, 280, 'service', 'updates views'),
      n('rdb', 'Read store', 450, 195, 'store', 'denormalized'),
      n('qry', 'OrderSummaryQuery', 450, 110, 'service', 'query'),
    ],
    deps: [
      ['api', 'cmd'],
      ['api', 'qry'],
      ['cmd', 'wm'],
      ['wm', 'wdb'],
      ['cmd', 'bus'],
      ['proj', 'bus'],
      ['proj', 'rdb'],
      ['qry', 'rdb'],
    ],
    flow: [
      { from: 'api', to: 'cmd', label: 'PlaceOrder', explain: 'A command expresses intent. It returns success or failure, not data.' },
      { from: 'cmd', to: 'wm', label: 'place()', explain: 'The write model enforces every invariant (stock, limits) in one consistent place.' },
      { from: 'wm', to: 'wdb', label: 'save', explain: 'The write store is optimized for correct updates, not for screens.' },
      { from: 'cmd', to: 'bus', label: 'OrderPlaced', explain: 'An event records what happened.', async: true },
      { from: 'bus', to: 'proj', label: 'consume', explain: 'A projector consumes events asynchronously. Until it runs, the read side is stale: eventual consistency.', async: true },
      { from: 'proj', to: 'rdb', label: 'upsert view', explain: 'Views are denormalized for exactly the queries the UI needs, so reads are cheap.' },
      { from: 'api', to: 'qry', label: 'GET summary', explain: 'Queries never touch the write model. Each side can use a different store and scale on its own.' },
      { from: 'qry', to: 'rdb', label: 'SELECT', explain: 'If the user reads right after writing they may not see the order yet; the UI has to account for it.' },
    ],
    tradeoffs: { pro: ['Reads and writes scale and evolve independently', 'Query models fit each screen'], con: ['Eventual consistency between sides', 'Much more moving parts; only worth it for complex domains or heavy reads'] },
  },
];

export function styleById(id: StyleId): Style {
  return STYLES.find((s) => s.id === id)!;
}

/** May module `a` depend on (import) module `b`? True if a dependency path a → … → b exists. */
export function mayDepend(style: Style, a: string, b: string): boolean {
  if (a === b) return true;
  const seen = new Set<string>([a]);
  const queue = [a];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const [f, t] of style.deps) {
      if (f !== cur || seen.has(t)) continue;
      if (t === b) return true;
      seen.add(t);
      queue.push(t);
    }
  }
  return false;
}

/** Point where the segment from the rect center toward (tx, ty) leaves the rect. */
export function clipToRect(node: ANode, tx: number, ty: number): { x: number; y: number } {
  const dx = tx - node.x;
  const dy = ty - node.y;
  if (dx === 0 && dy === 0) return { x: node.x, y: node.y };
  const sx = node.w / 2 / Math.abs(dx || 1e-9);
  const sy = node.h / 2 / Math.abs(dy || 1e-9);
  const s = Math.min(sx, sy);
  return { x: node.x + dx * s, y: node.y + dy * s };
}
