import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

try {
  const confPath = path.join(process.cwd(), 'backend', 'config', 'mcp.servers.json');
  const conf = JSON.parse(fs.readFileSync(confPath, 'utf8'));
  const mod = await import('@h1deya/langchain-mcp-tools');
  const { tools, cleanup } = await mod.convertMcpToLangchainTools(conf, { llmProvider: process.env.MCP_LLM_PROVIDER || 'openai' });
  console.log('MCP Tools Loaded:', tools.map(t => t.name));
  if (cleanup) await cleanup();
} catch (e) {
  console.error('Test failed:', e && e.message ? e.message : e);
  process.exit(1);
}
