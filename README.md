<div align="center">

# Text2ERP

### Type a business rule in plain English. Watch your ERP follow it.

A lightweight, Odoo-style ERP that turns everyday sentences into visual workflows<br>
across sales, inventory, approvals, purchasing, and accounting.

<p>
  <img src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/React_Flow-FF0072?style=for-the-badge&logo=react&logoColor=white" alt="React Flow" />
  <img src="https://img.shields.io/badge/Framer_Motion-0055FF?style=for-the-badge&logo=framer&logoColor=white" alt="Framer Motion" />
  <img src="https://img.shields.io/badge/MCP-JSON--RPC_2.0-0F766E?style=for-the-badge" alt="MCP JSON-RPC 2.0" />
  <img src="https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-D9481E?style=for-the-badge" alt="MIT License" /></a>
</p>

<p>
  <a href="https://pjoshiji.github.io/text2erp/"><strong>▶ Live Demo</strong></a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="#quickstart"><strong>Quickstart</strong></a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="#connect-any-ai-agent-mcp"><strong>Connect an AI Agent</strong></a>
  &nbsp;&nbsp;·&nbsp;&nbsp;
  <a href="https://github.com/pjoshiJi/text2erp"><strong>Source Code</strong></a>
</p>

</div>

---

> [!NOTE]
> **🎙️ New Feature: Voice-to-Rule**
>
> Tap the glowing **animated fluid voice orb** marked **NEW · Voice** and just say your business rule out loud. A live, mic-reactive fluid waveform follows your voice while the words stream in as a transcript, and the rule is then compiled automatically into an animated workflow graph. No microphone, or presenting on stage? Click **Try Demo Voice** and a sample rule plays out word by word, then compiles itself. Works with zero API keys.

---

## Launch Intro Video

See how Text2ERP turns a plain-English sentence into a working business workflow, from the first preview to connecting an AI agent.

**▶ [Watch the 32s 16:9 Launch Intro Video](docs/text2erp-intro.mp4)**

<a href="docs/text2erp-intro.mp4"><img src="docs/demo-preview.gif" alt="Animated Text2ERP preview" width="100%" /></a>

<sub>Write a rule → preview it → turn it on → watch your business follow it.</sub>

---

## Why Text2ERP

Small businesses change how they work all the time. A new customer needs a credit check, a discount needs a manager's approval, or low stock needs a reorder. In a traditional ERP, each of these changes usually means custom development. Text2ERP lets the person who knows the business write the rule themselves.

> If a sales order is over ₹5L from a new customer, hold it for Finance approval and reserve stock for 48 hours.

| | Traditional ERP Customization | Text2ERP |
|---|---|---|
| **Creating a rule** | Write a specification and wait for a developer or consultant | Type one sentence or pick an example |
| **Understanding the rule** | Read custom code or configuration screens | See an animated graph: **When this happens → Check this → Do this automatically** |
| **Testing before launch** | Set up a separate test environment | Click **Dry-Run** to see which existing records match, without changing anything |
| **Working across departments** | Connect separate modules with custom scripts | One rule updates sales, stock, approvals, and purchases together |
| **Explaining what happened** | Dig through technical logs | Read a plain-English activity log |
| **Connecting AI agents** | Build a custom integration | Copy the MCP configuration and connect |
| **Speaking a rule** *(New: Voice-to-Rule)* | Dictate changes to a developer who types them in later | Tap the animated fluid voice orb, speak the rule, and watch it compile into a workflow graph, or use one-click Demo Voice |

## Try it in five steps

1. Open the **[Live Demo](https://pjoshiji.github.io/text2erp/)**. The app starts with sample customers, products, orders, and rules.
2. Type a rule, click one of the examples, or tap the **NEW · Voice** orb and speak it (or use **Try Demo Voice**), then click **Build the flow**.
3. Click **Dry-Run** to preview the impact.
4. Click **Turn on**, or click **Test with a matching order** to enable the rule and send a matching order through it.
5. Approve or reject held orders under **Sign-off**. Use **Reset Demo Data** whenever you want to start fresh.

| Example | Rule |
|---|---|
| **Big order from a new buyer** | If a sales order is over ₹5L from a new customer, hold it for Finance approval and reserve stock for 48 hours. |
| **Low stock restock** | If any SKU drops below 20 units, auto-draft a vendor PO and alert Ops. |
| **Discount guardrail** | If discount is above 15%, lock the discount and hold for Management approval. |
| **Credit risk stop** | If a customer's overdue balance is above their credit limit, block the order and alert Finance. |
| **Reorder point refill** | If stock on hand falls below the reorder point, draft a purchase order for 50 units and alert Ops. |

The compiler understands amounts written as `₹5L`, `5 lakh`, `500000`, or `50k`, as well as new and repeat customers, regions, discounts, margins, credit limits, and stock levels.

## Bring Your Own AI Key (BYOK)

Text2ERP works **100% out of the box** with its built-in deterministic plain-English compiler. **Zero API key required.**

If you prefer to use your own AI model:

1. Click **AI Key (BYOK)** in the header.
2. Enter your OpenAI-compatible **API key**, **base URL**, and **model**, then save.
3. Build a rule as usual. If your provider doesn't respond successfully, Text2ERP falls back to the built-in compiler.

Your settings are stored strictly in your own browser's `localStorage` and are never sent to any Text2ERP backend. When you compile a rule with your key, your browser sends the request directly to the AI provider you configured. You can clear the saved key from the same dialog at any time.

## Live Demo vs Local Server

| | Live Demo | Local Server |
|---|---|---|
| **Where** | [https://pjoshiji.github.io/text2erp/](https://pjoshiji.github.io/text2erp/) | `npm run dev` → [http://localhost:3000](http://localhost:3000) |
| **What runs** | The complete interactive ERP, rule compiler, Dry-Run simulator, BYOK, and in-browser MCP playground | The complete ERP plus the full Node HTTP `/api/mcp` JSON-RPC 2.0 server and REST API |
| **Storage** | Your browser's `localStorage` | Server-side database shared by the studio and MCP tools |
| **AI agents** | Try MCP requests inside the browser | Connect external MCP clients to `http://localhost:3000/api/mcp` |

The GitHub Pages demo is a static site, so it does not host a public MCP or REST endpoint. Run the local server to connect an external AI agent.

## Connected ERP modules

| Module | What it does | How workflows use it |
|---|---|---|
| **Sales** | Tracks customers and sales orders, including totals, discounts, and order status | Confirms an order, holds it, blocks it, or locks its discount |
| **Inventory** | Shows stock on hand, reserved stock, and reorder points for each product | Reserves stock for a set number of hours and reacts when stock runs low |
| **Sign-off Approvals** | Collects decisions for Finance, Ops, and Management | Pauses an order until someone approves or rejects it, then updates the order and its stock |
| **Purchase Orders** | Lists draft orders to suppliers | Drafts a restocking order automatically when inventory is low |
| **Invoices** | Tracks paid, unpaid, and overdue invoices alongside customer credit | Gives credit-risk rules the overdue balances they need to stop risky orders |
| **Plain-English Activity Log** | Records each workflow run as a readable sentence with badges for the affected modules | Explains what happened and why, for every live execution |

## Architecture

The studio and connected AI agents use the same compiler and the same event engine. Rules are stored as structured data validated with Zod; the engine never evaluates user text as code.

![Text2ERP system architecture](docs/diagrams/architecture.png)

## Workflow execution

A rule can be previewed before it goes live. A dry run only reads existing records. A live event applies all of its changes in a single transaction and writes an explanation to the activity log.

![Text2ERP workflow execution](docs/diagrams/workflow-execution.png)

<details>
<summary><strong>See the compiled JSON behind a rule</strong></summary>

The studio keeps the full workflow under **Developer JSON**. Every compiled rule records the original sentence, its trigger, its conditions, and its actions. Excerpt:

```json
{
  "naturalLanguage": "If a Maharashtra order is over 8 lakh, hold it for Finance approval and reserve stock for 24 hours",
  "trigger": "ORDER_CREATED",
  "conditions": [
    { "field": "orderTotal", "operator": "gt", "value": 800000 },
    { "field": "customerRegion", "operator": "eq", "value": "Maharashtra" }
  ]
}
```

Available actions include holding an order for approval, reserving stock, blocking an order, drafting a purchase order, locking a discount, and sending an alert.

</details>

## Data model and design

Seven core entities connect the ERP. Orders, approvals, and purchases stay linked, and every execution is recorded against the rule that ran.

![Text2ERP data model and design](docs/diagrams/design-data-model.png)

The interface is designed for people who have never used an ERP. Everyday wording replaces ERP terms, the most important action is always visible, and technical details stay tucked away.

| Design element | Implementation |
|---|---|
| **Colors** | Warm paper `#F7F5F0`, white cards `#FFFFFF`, charcoal text `#18181B`, vermilion `#D9481E` for main actions, and teal `#0F766E` for completed states |
| **Typography** | Plus Jakarta Sans for the interface and IBM Plex Mono for SKUs, amounts, and JSON |
| **Motion** | Framer Motion transitions and a step-by-step pulse through the workflow when a rule fires, with reduced-motion support |
| **Guidance** | A skippable first-visit tour, example rules, and one-click test orders |
| **Storage** | Local server: shared server-side state with transactional updates, used by both the studio and MCP tools. Live demo: browser `localStorage` |

## Screenshots

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/studio-workflow.png"><img src="docs/screenshots/studio-workflow.png" alt="Text2ERP studio with a compiled workflow" width="100%" /></a>
      <p align="center"><strong>Workflow Studio</strong><br/>A sentence becomes a visual workflow.</p>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/live-order-execution.png"><img src="docs/screenshots/live-order-execution.png" alt="A matching ₹5.27L order paused for Finance sign-off" width="100%" /></a>
      <p align="center"><strong>Live Order Execution</strong><br/>A ₹5.27L order is paused for Finance sign-off.</p>
    </td>
  </tr>
</table>

<p align="center">
  <a href="docs/screenshots/mcp-agent-connect.png"><img src="docs/screenshots/mcp-agent-connect.png" alt="Connect AI Agent dialog showing a successful live MCP connection" width="100%" /></a>
</p>
<p align="center"><strong>Connect AI Agent</strong><br/>Copy the configuration and test the MCP connection without leaving the app.</p>

## Connect Any AI Agent (MCP)

Text2ERP includes a **Model Context Protocol** server over Streamable HTTP using **JSON-RPC 2.0**. In the live demo, click **Connect AI Agent (MCP)** to try MCP requests in the browser. To connect an external MCP client, start the local server with `npm run dev` and use:

```json
{
  "mcpServers": {
    "text2erp": {
      "url": "http://localhost:3000/api/mcp"
    }
  }
}
```

| Tool | Access | What it does |
|---|---|---|
| `list_workflow_rules` | Read | Lists saved workflow rules and whether each one is enabled |
| `create_rule_from_text` | Write | Compiles a plain-English rule and saves and enables it |
| `simulate_sales_order` | Write | Sends a sales order through the ERP and its active workflows |
| `get_inventory_status` | Read | Returns current stock levels and reservations |
| `list_pending_approvals` | Read | Lists orders waiting for sign-off |
| `decide_approval` | Write | Approves or rejects a held order |
| `get_execution_log` | Read | Returns the plain-English history of workflow executions |

Test the connection from a terminal:

```bash
curl -s http://localhost:3000/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

Create a rule through MCP:

```bash
curl -s http://localhost:3000/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"create_rule_from_text","arguments":{"text":"If discount is above 20%, lock the discount and alert Management"}}}'
```

> **Note:** The MCP endpoint is open for demonstration and includes tools that change data. Add authentication before exposing it to untrusted users or connecting real business data.

## REST and discovery API

These endpoints are available when running the local server.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/compile` | Compiles plain English into a validated workflow. Body: `{"text": "..."}` |
| `POST` | `/api/rules` | Saves a compiled workflow. Body: `{"workflow": {...}, "enabled": true}` |
| `POST` | `/api/dry-run` | Previews a workflow against existing records without changing data. Body: `{"workflow": {...}}` |
| `POST` | `/api/magic-order` | Creates and runs an order that matches a saved rule. Body: `{"ruleId": "..."}` |
| `POST` | `/api/orders` | Places a custom sales order |
| `POST` | `/api/approvals/{id}` | Approves or rejects a held order. Body: `{"decision": "approve"}` or `{"decision": "reject"}` |
| `GET` | `/api/state` | Returns customers, products, orders, invoices, approvals, purchases, rules, and logs |
| `POST` | `/api/reset` | Restores the original demo data |
| `GET`, `POST` | `/api/mcp` | `GET` describes the MCP endpoint; `POST` handles JSON-RPC 2.0 requests |
| `GET` | `/api/openapi.json` | OpenAPI specification for the API |
| `GET` | `/llms.txt` | Plain-text guide to Text2ERP for AI agents |
| `GET` | `/api/health` | Service health check |

Compile a rule:

```bash
curl -s http://localhost:3000/api/compile \
  -H 'Content-Type: application/json' \
  -d '{"text":"If a sales order is over ₹5L from a new customer, hold it for Finance approval and reserve stock for 48 hours"}'
```

## Quickstart

Requires Node.js and npm.

```bash
git clone https://github.com/pjoshiJi/text2erp.git
cd text2erp
npm install
npm run dev
```

Open **http://localhost:3000**. Text2ERP runs entirely on its built-in deterministic plain-English compiler. No external API keys or additional configuration are needed.

To run a production build:

```bash
npm run build
npm run start
```

To build the static GitHub Pages version:

```bash
npm run build:pages
```

The exported site is written to `out/`.

## Tech stack

| Layer | Technology |
|---|---|
| Application | Next.js (App Router), TypeScript |
| Interface | Tailwind CSS, Lucide icons |
| Workflow canvas | React Flow (`@xyflow/react`) |
| Animation | Framer Motion |
| Rule validation | Zod |
| Agent integration | MCP over JSON-RPC 2.0, REST, OpenAPI |

## License

Released under the [MIT License](LICENSE).

---

<div align="center">
  Built by <a href="https://github.com/pjoshiJi"><strong>Prafull Joshi</strong></a>
  <br/><br/>
  <sub>erp · odoo · workflow-automation · no-code · natural-language · mcp · nextjs · typescript</sub>
</div>
