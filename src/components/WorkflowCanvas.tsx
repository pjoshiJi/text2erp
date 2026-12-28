"use client";

import { useEffect, useMemo } from "react";
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { motion, useReducedMotion } from "framer-motion";
import { humanAction, humanCondition, humanTrigger } from "@/lib/format";
import type { Workflow } from "@/lib/types";

type FlowNodeData = {
  kind: "trigger" | "condition" | "action";
  eyebrow: string;
  title: string;
  pulsing: boolean;
};

function FlowNode({ data }: NodeProps<Node<FlowNodeData>>) {
  const reduce = useReducedMotion();
  const tone =
    data.kind === "trigger"
      ? "border-ink"
      : data.kind === "condition"
        ? "border-amber"
        : "border-emerald";
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 10, scale: 0.96 }}
      animate={{
        opacity: 1,
        y: 0,
        scale: data.pulsing && !reduce ? 1.03 : 1,
        boxShadow: data.pulsing
          ? "0 0 0 3px rgba(217,72,30,0.18), 0 10px 24px rgba(24,24,27,0.08)"
          : "0 8px 20px rgba(24,24,27,0.05)",
      }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className={`min-w-[190px] max-w-[230px] rounded-2xl border bg-white px-3.5 py-3 ${tone} ${
        data.pulsing ? "ring-2 ring-accent/40" : ""
      }`}
    >
      <Handle type="target" position={Position.Left} className="!h-2 !w-2 !border-0 !bg-[#c4bdb2]" />
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{data.eyebrow}</p>
      <p className="mt-1 text-sm font-medium leading-5 text-ink">{data.title}</p>
      <Handle type="source" position={Position.Right} className="!h-2 !w-2 !border-0 !bg-[#c4bdb2]" />
    </motion.div>
  );
}

const nodeTypes = { flow: FlowNode };

export function WorkflowCanvas({
  workflow,
  pulseIds,
}: {
  workflow: Workflow | null;
  pulseIds: string[];
}) {
  return (
    <div className="h-[380px] overflow-hidden rounded-2xl border border-line bg-[#fbfaf7] md:h-[480px]">
      <ReactFlowProvider>
        <CanvasInner workflow={workflow} pulseIds={pulseIds} />
      </ReactFlowProvider>
    </div>
  );
}

function CanvasInner({ workflow, pulseIds }: { workflow: Workflow | null; pulseIds: string[] }) {
  const { fitView } = useReactFlow();
  const { nodes, edges } = useMemo(() => buildGraph(workflow, pulseIds), [workflow, pulseIds]);

  useEffect(() => {
    const id = window.setTimeout(() => fitView({ padding: 0.32, duration: 280 }), 80);
    return () => window.clearTimeout(id);
  }, [fitView, workflow, pulseIds.length]);

  if (!workflow) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted">
        Type a rule above. The flow will appear here as When this happens → Check this → Do this automatically.
      </div>
    );
  }

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      fitView
      minZoom={0.35}
      maxZoom={1.4}
      proOptions={{ hideAttribution: true }}
      nodesDraggable
      panOnScroll
      style={{ width: "100%", height: "100%" }}
    >
      <Background color="#e4e0d8" gap={22} />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}

function buildGraph(workflow: Workflow | null, pulseIds: string[]): { nodes: Node<FlowNodeData>[]; edges: Edge[] } {
  if (!workflow) return { nodes: [], edges: [] };
  const nodes: Node<FlowNodeData>[] = [
    {
      id: "trigger",
      type: "flow",
      position: { x: 0, y: 120 },
      data: {
        kind: "trigger",
        eyebrow: "When this happens",
        title: humanTrigger(workflow.trigger),
        pulsing: pulseIds.includes("trigger"),
      },
    },
  ];
  const edges: Edge[] = [];
  workflow.conditions.forEach((condition, index) => {
    const id = `cond-${index}`;
    nodes.push({
      id,
      type: "flow",
      position: { x: 260, y: 24 + index * 108 },
      data: {
        kind: "condition",
        eyebrow: "Check this",
        title: humanCondition(condition),
        pulsing: pulseIds.includes(id),
      },
    });
    edges.push({
      id: `e-trigger-${id}`,
      source: "trigger",
      target: id,
      animated: true,
      className: pulseIds.includes(id) || pulseIds.includes("trigger") ? "pulse" : "",
    });
  });
  const lastCond = workflow.conditions.length ? `cond-${workflow.conditions.length - 1}` : "trigger";
  workflow.actions.forEach((action, index) => {
    const id = `act-${index}`;
    nodes.push({
      id,
      type: "flow",
      position: { x: 530, y: 24 + index * 108 },
      data: {
        kind: "action",
        eyebrow: "Do this automatically",
        title: humanAction(action),
        pulsing: pulseIds.includes(id),
      },
    });
    const source = workflow.conditions.length ? `cond-${Math.min(index, workflow.conditions.length - 1)}` : lastCond;
    edges.push({
      id: `e-${source}-${id}`,
      source,
      target: id,
      animated: true,
      className: pulseIds.includes(id) ? "pulse" : "",
    });
  });
  return { nodes, edges };
}
