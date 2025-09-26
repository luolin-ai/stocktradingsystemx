import { z } from "zod";
import { StructuredTool } from "@langchain/core/tools";

export class HandoffTool extends StructuredTool {
	name = "handoff" as const;
	description = "將控制權移交給其他代理。入參: to(WRITER/REVIEWER/DATA/QUANT/PUBLISH)，payload 可選。返回 { handoff: { to, payload } }";
	schema = z.object({ to: z.string().min(2), payload: z.any().optional() });
	async _call(input: z.infer<typeof this.schema>): Promise<string> {
		return JSON.stringify({ handoff: { to: String(input.to || '').toUpperCase(), payload: input.payload ?? null } });
	}
} 