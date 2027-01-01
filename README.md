# Text2ERP

Type or speak a business rule in plain English and turn it into a live ERP workflow across sales, inventory, approvals, and purchasing.

Live demo: [pjoshiji.github.io/text2erp](https://pjoshiji.github.io/text2erp/)

![Text2ERP live workflow studio](docs/screenshots/studio-live.png)

<p align="center">
  <img src="docs/demo-preview.gif" alt="Text2ERP animated preview" width="100%" />
</p>

## What it does

- **Plain-English rules**: Type a sentence like *"If a sales order is over ₹5L from a new customer, hold it for Finance approval and reserve stock for 48 hours"* and compile it into a visual React Flow graph.
- **Voice-to-Rule**: Speak a business rule using your mic (or test with Demo Voice) to build a workflow hands-free.
- **Dry-run before going live**: Preview which existing orders a rule would match before turning it on.
- **Transactional execution**: Live orders run through active rules in a single transaction, pausing approvals, reserving stock, drafting purchase orders, and logging why each action fired.
- **MCP JSON-RPC endpoint**: Expose rules, simulations, and approvals over `/api/mcp` and `/api/openapi.json`.

## How to run it

Requires Node.js 20+.

```bash
git clone https://github.com/pjoshiJi/text2erp.git
cd text2erp
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For a production build:

```bash
npm run build
npm run start
```

To typecheck:

```bash
npm run typecheck
```

## Tech stack

Next.js 15, React 19, TypeScript, Tailwind CSS 4, React Flow (`@xyflow/react`), Framer Motion, Zod, PGlite / PostgreSQL.

## Screenshots

| Workflow Studio | Live Order Execution |
|---|---|
| ![Compiled workflow](docs/screenshots/studio-workflow.png) | ![Live order execution](docs/screenshots/live-order-execution.png) |

![MCP endpoint dialog](docs/screenshots/mcp-live.png)

## Project layout

```text
text2erp/
├── src/
│   ├── app/
│   │   ├── api/            # compile, dry-run, orders, rules, approvals, mcp, health
│   │   └── page.tsx
│   ├── components/         # App, WorkflowCanvas, VoiceToRule, McpModal, Tour
│   └── lib/                # compiler, engine, db, browser-store, mcp-core
├── migrations/             # SQL schema migrations
├── docs/
│   ├── screenshots/        # App screenshots
│   └── diagrams/           # Architecture and data model diagrams
└── scripts/                # Build and migration helpers
```

## License

MIT
