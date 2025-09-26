#!/usr/bin/env node
import fs from 'fs';
import path from 'path';

const root = process.cwd();
const standaloneDir = path.join(root, '.next', 'standalone');
const staticSrc = path.join(root, '.next', 'static');
const staticDest = path.join(standaloneDir, '.next', 'static');
const publicSrc = path.join(root, 'public');
const publicDest = path.join(standaloneDir, 'public');

function copyDir(src, dest) {
	if (!fs.existsSync(src)) return;
	fs.mkdirSync(dest, { recursive: true });
	for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
		const s = path.join(src, entry.name);
		const d = path.join(dest, entry.name);
		if (entry.isDirectory()) copyDir(s, d);
		else fs.copyFileSync(s, d);
	}
}

if (!fs.existsSync(standaloneDir)) {
	console.error('[postbuild] .next/standalone 不存在，请先执行 next build');
	process.exit(0);
}

// 复制 .next/static
if (fs.existsSync(staticSrc)) {
	copyDir(staticSrc, staticDest);
	console.log('[postbuild] 已复制 .next/static → .next/standalone/.next/static');
} else {
	console.warn('[postbuild] 未找到 .next/static');
}

// 复制 public
if (fs.existsSync(publicSrc)) {
	copyDir(publicSrc, publicDest);
	console.log('[postbuild] 已复制 public → .next/standalone/public');
} else {
	console.warn('[postbuild] 未找到 public 目录');
} 