import fs from 'fs';
import path from 'path';
import type { DynamicStructuredTool } from '@langchain/core/tools';
import { buildLangChainToolsFromOpenAPI, loadOpenAPISchemaFromUrl } from '../tools/openapiTools';

export interface OpenAPIToolEntry {
  type?: 'openapi';
  url?: string; // OpenAPI 文档 URL
  spec?: any;   // 直接内嵌 OpenAPI 文档
  baseUrlOverride?: string;
}

export interface ToolManifest {
  // 允许直接给一个 OpenAPI 文档
  openapi?: any;
  // 或者一个列表
  tools?: OpenAPIToolEntry[];
}

let cachedTools: DynamicStructuredTool[] | null = null;
let initialized = false;

function isOpenAPIDoc(obj: any): boolean {
  return obj && (typeof obj === 'object') && (obj.openapi || obj.swagger);
}

async function buildFromEntry(entry: OpenAPIToolEntry): Promise<DynamicStructuredTool[]> {
  const items: DynamicStructuredTool[] = [];
  const type = entry.type || 'openapi';
  if (type !== 'openapi') return items;
  let spec: any = null;
  if (entry.spec && isOpenAPIDoc(entry.spec)) {
    spec = entry.spec;
  } else if (entry.url) {
    spec = await loadOpenAPISchemaFromUrl(entry.url);
  }
  if (spec) {
    items.push(...buildLangChainToolsFromOpenAPI(spec, { baseUrlOverride: entry.baseUrlOverride }));
  }
  return items;
}

async function buildFromManifest(obj: any): Promise<DynamicStructuredTool[]> {
  const tools: DynamicStructuredTool[] = [];
  // 1) 直接是 OpenAPI 文档
  if (isOpenAPIDoc(obj)) {
    tools.push(...buildLangChainToolsFromOpenAPI(obj));
    return tools;
  }
  // 2) 包含 openapi 字段
  if (isOpenAPIDoc(obj?.openapi)) {
    tools.push(...buildLangChainToolsFromOpenAPI(obj.openapi));
  }
  // 3) tools 列表
  if (Array.isArray(obj?.tools)) {
    for (const entry of obj.tools) {
      tools.push(...(await buildFromEntry(entry)));
    }
  }
  // 4) 如果是数组，则每项当作 entry 或 openapi 文档
  if (Array.isArray(obj)) {
    for (const item of obj) {
      if (isOpenAPIDoc(item)) {
        tools.push(...buildLangChainToolsFromOpenAPI(item));
      } else if (item && typeof item === 'object') {
        tools.push(...(await buildFromEntry(item as OpenAPIToolEntry)));
      }
    }
  }
  return tools;
}

export async function initializeToolRegistryFromDir(dir?: string) {
  if (initialized && cachedTools) return cachedTools;
  const baseDir = dir || process.env.AI_TOOLS_DIR || path.join(process.cwd(), 'backend', 'ai', 'tools');
  const result: DynamicStructuredTool[] = [];
  try {
    if (!fs.existsSync(baseDir)) {
      initialized = true;
      cachedTools = result;
      return result;
    }
    const files = fs.readdirSync(baseDir).filter((f) => f.toLowerCase().endsWith('.json'));
    for (const file of files) {
      const full = path.join(baseDir, file);
      try {
        const txt = fs.readFileSync(full, 'utf8');
        const json = JSON.parse(txt);
        const tools = await buildFromManifest(json);
        result.push(...tools);
      } catch (e) {
        console.warn('[toolRegistry] failed to load', file, e);
      }
    }
  } finally {
    initialized = true;
    cachedTools = result;
  }
  return result;
}

export function getRegisteredTools(): DynamicStructuredTool[] {
  return cachedTools || [];
}

export function resetToolRegistryForTest() {
  initialized = false;
  cachedTools = null;
} 