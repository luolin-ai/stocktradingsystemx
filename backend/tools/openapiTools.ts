import SwaggerParser from '@apidevtools/swagger-parser';
import type { OpenAPI } from 'openapi-types';
import { z } from 'zod';
import { DynamicStructuredTool } from '@langchain/core/tools';
import qs from 'querystring';

export const loadOpenAPISchemaFromUrl = async (url: string) => {
  return SwaggerParser.bundle(url) as Promise<OpenAPI.Document>;
};

export const checkOpenAPISchemaValid = async (str: string) => {
  try {
    const res = await SwaggerParser.validate(JSON.parse(str));
    return !!res;
  } catch (error) {
    return false;
  }
};

export interface BuildToolsOptions {
  baseUrlOverride?: string;
  prefixParams?: boolean; // 是否给 path/query 参数加前缀，避免同名冲突
}

function guessBaseUrl(spec: any, override?: string): string | undefined {
  if (override) return override;
  const servers = (spec as any)?.servers;
  if (Array.isArray(servers) && servers.length > 0) {
    return String(servers[0].url);
  }
  return undefined;
}

function toZodFromSchema(schema: any): z.ZodTypeAny {
  if (!schema) return z.any();
  const type = schema.type || (schema.properties ? 'object' : undefined);
  switch (type) {
    case 'string': return z.string();
    case 'integer': return z.number().int();
    case 'number': return z.number();
    case 'boolean': return z.boolean();
    case 'array': return z.array(toZodFromSchema(schema.items));
    case 'object':
    default: {
      const props = schema.properties || {};
      const shape: Record<string, z.ZodTypeAny> = {};
      for (const key of Object.keys(props)) {
        shape[key] = toZodFromSchema(props[key]);
      }
      let obj = z.object(shape);
      if (Array.isArray(schema.required) && schema.required.length > 0) {
        obj = obj.required(schema.required as any);
      }
      return obj;
    }
  }
}

function sanitizeName(name: string) {
  return name.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 64);
}

export function buildLangChainToolsFromOpenAPI(spec: any, options?: BuildToolsOptions) {
  const tools: DynamicStructuredTool[] = [];
  const baseUrl = guessBaseUrl(spec, options?.baseUrlOverride) || '';
  const prefixParams = options?.prefixParams !== false;

  const paths = (spec as any)?.paths || {};
  for (const rawPath of Object.keys(paths)) {
    const pathItem = paths[rawPath];
    for (const method of Object.keys(pathItem)) {
      const op = pathItem[method];
      if (!op || typeof op !== 'object') continue;
      const operationId = op.operationId || `${method.toUpperCase()} ${rawPath}`;
      const name = sanitizeName(operationId);
      const summary = op.summary || op.description || `${method.toUpperCase()} ${rawPath}`;

      const pathParams = (op.parameters || []).filter((p: any) => p.in === 'path');
      const queryParams = (op.parameters || []).filter((p: any) => p.in === 'query');
      const requestBody = op.requestBody?.content?.['application/json']?.schema;

      // 组装 Zod schema
      const zodShape: Record<string, z.ZodTypeAny> = {};
      const requiredKeys: string[] = [];

      for (const p of pathParams) {
        const key = prefixParams ? `path_${p.name}` : p.name;
        zodShape[key] = toZodFromSchema(p.schema || { type: 'string' });
        if (p.required) requiredKeys.push(key);
      }
      for (const p of queryParams) {
        const key = prefixParams ? `query_${p.name}` : p.name;
        zodShape[key] = toZodFromSchema(p.schema || { type: 'string' });
        if (p.required) requiredKeys.push(key);
      }
      if (requestBody) {
        zodShape['body'] = toZodFromSchema(requestBody);
        // OpenAPI 指定 required 的情况在 schema 内部
      }

      let schema = z.object(zodShape as any);
      if (requiredKeys.length > 0) schema = schema.required(requiredKeys as any);

      const urlTemplate = rawPath;

      const tool = new DynamicStructuredTool({
        name,
        description: summary,
        schema,
        func: async (args: Record<string, any>) => {
          try {
            // 构建路径
            let finalPath = urlTemplate;
            for (const p of pathParams) {
              const key = prefixParams ? `path_${p.name}` : p.name;
              const val = args[key];
              if (typeof val === 'undefined') continue;
              finalPath = finalPath.replace(`{${p.name}}`, encodeURIComponent(String(val)));
            }
            // 构建查询
            const queryObj: Record<string, any> = {};
            for (const p of queryParams) {
              const key = prefixParams ? `query_${p.name}` : p.name;
              const val = args[key];
              if (typeof val !== 'undefined') queryObj[p.name] = val;
            }
            const queryStr = Object.keys(queryObj).length ? `?${qs.stringify(queryObj)}` : '';
            const url = `${baseUrl}${finalPath}${queryStr}`;

            const init: RequestInit = { method: method.toUpperCase() } as any;
            if (requestBody && typeof args.body !== 'undefined') {
              init.headers = { 'content-type': 'application/json', ...(init.headers || {}) } as any;
              init.body = JSON.stringify(args.body);
            }
            const res = await fetch(url, init);
            const text = await res.text();
            if (!res.ok) {
              return `HTTP ${res.status} ${res.statusText}: ${text}`;
            }
            try {
              const json = JSON.parse(text);
              return JSON.stringify(json);
            } catch {
              return text;
            }
          } catch (e: any) {
            return `error: ${String(e?.message || e)}`;
          }
        },
      });

      tools.push(tool);
    }
  }

  return tools;
} 