import fs from 'fs';
import path from 'path';

interface YahooConfig {
  headers?: Record<string, string>;
  query?: Record<string, string>;
}

let cached: YahooConfig | null = null;

export function loadYahooConfig(): YahooConfig {
  if (cached) return cached;
  const defaultPath = path.join(process.cwd(), 'backend', 'config', 'yahoo.json');
  const filePath = process.env.YF_HEADERS_JSON || defaultPath;
  try {
    if (fs.existsSync(filePath)) {
      const txt = fs.readFileSync(filePath, 'utf8');
      const json = JSON.parse(txt);
      if (json && typeof json === 'object') {
        cached = {
          headers: json.headers && typeof json.headers === 'object' ? json.headers : undefined,
          query: json.query && typeof json.query === 'object' ? json.query : undefined,
        };
        return cached;
      }
    }
  } catch (e) {
    // ignore parse errors; fall back to empty
  }
  cached = {};
  return cached;
} 