export function buildOpenApi() {
  return {
    openapi: "3.1.0",
    info: {
      title: "Text2ERP API",
      version: "1.0.0",
      description:
        "Plain-English workflow studio on a mini ERP. Compile rules, dry-run them, create orders, decide approvals, and connect agents over MCP.",
    },
    servers: [{ url: "/" }],
    paths: {
      "/api/health": {
        get: { summary: "Health check", responses: { "200": { description: "Service is up" } } },
      },
      "/api/state": {
        get: { summary: "Read the live ERP snapshot", responses: { "200": { description: "Current state" } } },
      },
      "/api/compile": {
        post: {
          summary: "Compile a plain-English rule into a workflow",
          requestBody: {
            required: true,
            content: { "application/json": { schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } } },
          },
          responses: { "200": { description: "Compiled workflow" } },
        },
      },
      "/api/rules": {
        post: { summary: "Save a compiled rule", responses: { "200": { description: "Saved rule" } } },
      },
      "/api/rules/{id}": {
        patch: { summary: "Turn a rule on or off", responses: { "200": { description: "Updated rule" } } },
        delete: { summary: "Delete a rule", responses: { "200": { description: "Deleted" } } },
      },
      "/api/dry-run": {
        post: { summary: "Preview a rule against current records", responses: { "200": { description: "Impact summary" } } },
      },
      "/api/orders": {
        post: { summary: "Create a sales order and run live rules", responses: { "200": { description: "Order result" } } },
      },
      "/api/magic-order": {
        post: { summary: "Fire a matching order for a rule", responses: { "200": { description: "Order result" } } },
      },
      "/api/approvals/{id}": {
        post: { summary: "Approve or reject a held order", responses: { "200": { description: "Decision result" } } },
      },
      "/api/reset": {
        post: { summary: "Reset demo data", responses: { "200": { description: "Fresh seed" } } },
      },
      "/api/mcp": {
        get: { summary: "MCP endpoint info", responses: { "200": { description: "MCP details" } } },
        post: { summary: "JSON-RPC 2.0 MCP", responses: { "200": { description: "JSON-RPC response" } } },
      },
    },
  };
}
