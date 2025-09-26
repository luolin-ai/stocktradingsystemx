#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import argparse
import concurrent.futures
import csv
import json
import os
import sys
import time
import traceback
from typing import Dict, Optional, Tuple, List

import requests

DEFAULT_BASE_URL = os.environ.get('INNOX_BASE_URL', 'http://localhost:3000')


def _normalize_hk_digits(raw: str) -> str:
	digits = ''.join(ch for ch in str(raw or '') if ch.isdigit())
	if len(digits) == 5 and digits.startswith('0'):
		return digits[1:]  # 只去掉最左側一個0
	if len(digits) > 4:
		return digits[-4:]  # 取末4位
	return digits.zfill(4)  # 左補零至4位


def normalize_symbol(sym: str) -> str:
	if not sym:
		return sym
	s = sym.strip().upper().replace(' ', '')
	# 港股形態
	if s.endswith(':HK') or s.endswith('.HK'):
		head = s[:-3]
		d = _normalize_hk_digits(head)
		return f"{d}:HK"
	if s.startswith('HK') and s[2:].isdigit():
		d = _normalize_hk_digits(s[2:])
		return f"{d}:HK"
	if s.isdigit() and 1 <= len(s) <= 6:
		d = _normalize_hk_digits(s)
		return f"{d}:HK"
	# 其它市場：.SUFFIX -> :SUFFIX
	if s.endswith('.US'):
		return s.replace('.US', ':US')
	if s.endswith('.SZ'):
		return s.replace('.SZ', ':SZ')
	if s.endswith('.SH'):
		return s.replace('.SH', ':SH')
	return s


def read_name_mapping(path: Optional[str]) -> Dict[str, str]:
	mapping: Dict[str, str] = {}
	if not path:
		return mapping
	if not os.path.isfile(path):
		print(f"[warn] name file not found: {path}")
		return mapping
	with open(path, 'r', encoding='utf-8') as f:
		# auto detect csv/tsv
		dialect = csv.Sniffer().sniff(f.read(1024), delimiters=',\t')
		f.seek(0)
		reader = csv.reader(f, dialect)
		for row in reader:
			if not row:
				continue
			key = normalize_symbol(str(row[0]).strip())
			val = str(row[1]).strip() if len(row) > 1 else ''
			if key:
				mapping[key] = val
	return mapping


def read_from_json(path: str) -> Tuple[List[str], Dict[str, str]]:
	"""Load symbols and names from a JSON array file with objects like {"symbol":"00001", "name":"長和"}."""
	if not os.path.isfile(path):
		raise FileNotFoundError(f"json file not found: {path}")
	with open(path, 'r', encoding='utf-8') as f:
		data = json.load(f)
	symbols: List[str] = []
	name_map: Dict[str, str] = {}
	if isinstance(data, list):
		for item in data:
			try:
				raw_sym = str((item or {}).get('symbol', '')).strip()
				name = str((item or {}).get('name', '')).strip()
				if not raw_sym:
					continue
				s = normalize_symbol(raw_sym)
				if s and s not in symbols:
					symbols.append(s)
				if name:
					name_map[s] = name
			except Exception:
				continue
	return symbols, name_map


def load_symbols(args: argparse.Namespace) -> List[str]:
	symbols: List[str] = []
	if args.symbols:
		for raw in args.symbols.split(','):
			if raw.strip():
				symbols.append(normalize_symbol(raw))
	if args.file:
		if not os.path.isfile(args.file):
			print(f"[error] symbols file not found: {args.file}")
			return symbols
		# auto-detect JSON list file
		if args.file.lower().endswith('.json'):
			try:
				json_syms, _ = read_from_json(args.file)
				return json_syms
			except Exception as e:
				print(f"[warn] failed to parse json symbols: {e}")
		with open(args.file, 'r', encoding='utf-8') as f:
			for line in f:
				s = line.strip()
				if not s or s.startswith('#'):
					continue
				symbols.append(normalize_symbol(s))
	# de-dup preserve order
	seen = set()
	uniq: List[str] = []
	for s in symbols:
		if s and s not in seen:
			uniq.append(s)
			seen.add(s)
	return uniq


def safe_filename(symbol: str) -> str:
	return symbol.replace(':', '_').replace('/', '_').replace('\\', '_')


def do_post_generate(session: requests.Session, base_url: str, symbol: str, name: str, force: bool, timeout: float) -> Tuple[bool, str]:
	url = f"{base_url.rstrip('/')}/api/innox/charting/ai-dcf"
	payload = {"symbol": symbol, "name": name, "force": bool(force)}
	try:
		r = session.post(url, json=payload, headers={"Accept": "application/json"}, timeout=timeout)
		r.raise_for_status()
		j = r.json()
		if not j.get('success'):
			return False, str(j)
		return True, 'ok'
	except requests.ReadTimeout as e:
		# POST 超時：視作可能已被後端接收，返回超時信號，讓上層進入輪詢
		return False, f"timeout: {type(e).__name__}: {str(e)}"
	except requests.RequestException as e:
		return False, f"{type(e).__name__}: {str(e)}"
	except Exception as e:
		return False, f"Unhandled: {type(e).__name__}: {str(e)}"


def do_get_markdown(session: requests.Session, base_url: str, symbol: str, timeout: float) -> Tuple[bool, Optional[str], Optional[dict], str, int]:
	url = f"{base_url.rstrip('/')}/api/innox/charting/ai-dcf"
	params = {"symbol": symbol}
	status = 0
	try:
		r = session.get(url, params=params, headers={"Accept": "application/json"}, timeout=timeout)
		status = r.status_code
		if r.status_code == 404:
			return False, None, None, 'not_found', 404
		r.raise_for_status()
		j = r.json()
		if j.get('success') and isinstance(j.get('markdown'), str):
			return True, j['markdown'], j, 'ok', r.status_code
		return False, None, j, 'bad_json', r.status_code
	except requests.RequestException as e:
		return False, None, None, f"{type(e).__name__}: {str(e)}", status or 0
	except Exception as e:
		return False, None, None, f"Unhandled: {type(e).__name__}: {str(e)}", status or 0


def process_one(symbol: str, name: str, base_url: str, out_dir: str, force: bool, poll_timeout: float, poll_interval: float, req_timeout: float) -> Dict[str, str]:
	res: Dict[str, str] = {"symbol": symbol, "status": "pending"}
	s = requests.Session()
	# 1) 先查庫
	ok, md, meta, msg, code = do_get_markdown(s, base_url, symbol, req_timeout)
	if ok and md is not None:
		res["status"] = "found"
		res["source"] = "db"
		# 保存
		os.makedirs(out_dir, exist_ok=True)
		fn = os.path.join(out_dir, f"{safe_filename(symbol)}.md")
		with open(fn, 'w', encoding='utf-8') as f:
			f.write(md)
		res["file"] = fn
		return res
	# 2) 未命中 -> 生成
	ok_post, err = do_post_generate(s, base_url, symbol, name, force, req_timeout)
	if not ok_post:
		# 若為超時類錯誤，進入輪詢等待入庫
		if isinstance(err, str) and ('timeout' in err.lower() or 'readtimeout' in err.lower()):
			pass
		else:
			res["status"] = "post_failed"
			res["error"] = err
			return res
	# 3) 輪詢入庫結果
	deadline = time.time() + poll_timeout
	while time.time() < deadline:
		ok2, md2, meta2, msg2, code2 = do_get_markdown(s, base_url, symbol, req_timeout)
		if ok2 and md2 is not None:
			os.makedirs(out_dir, exist_ok=True)
			fn = os.path.join(out_dir, f"{safe_filename(symbol)}.md")
			with open(fn, 'w', encoding='utf-8') as f:
				f.write(md2)
			res["status"] = "generated"
			res["file"] = fn
			res["source"] = "db_after_generate"
			return res
		time.sleep(poll_interval)
	# 4) 超時
	res["status"] = "timeout"
	res["error"] = "poll_timeout"
	return res


def main():
	parser = argparse.ArgumentParser(description='Batch generate AI DCF (繁體香港)，先入庫再展示（僅從DB讀取）。')
	parser.add_argument('--base-url', default=DEFAULT_BASE_URL, help='後端基地址，例如 http://localhost:3000')
	parser.add_argument('--symbols', default='', help='逗號分隔的代碼列表，例如 0700.HK,9988.HK')
	parser.add_argument('--file', default='', help='文本文件路徑，每行一個代碼；或直接給 JSON 將自動識別')
	parser.add_argument('--json', default='', help='JSON 文件，形如 [{"symbol":"00001","name":"長和"}, ...]')
	parser.add_argument('--names', default='', help='可選：CSV/TSV 符號-名稱映射，兩列')
	parser.add_argument('--concurrency', type=int, default=4, help='並發數（默認 4）')
	parser.add_argument('--force', action='store_true', help='是否強制重新生成覆蓋入庫')
	parser.add_argument('--poll-timeout', type=float, default=180.0, help='輪詢最長秒數（默認 180）')
	parser.add_argument('--poll-interval', type=float, default=2.0, help='輪詢間隔秒數（默認 2）')
	parser.add_argument('--req-timeout', type=float, default=60.0, help='單次請求超時秒（默認 60）')
	parser.add_argument('--out-dir', default=os.path.join('python', 'out', 'dcf'), help='輸出 Markdown 目錄（默認 python/out/dcf）')
	args = parser.parse_args()

	# 優先使用 --json
	symbols: List[str] = []
	name_map: Dict[str, str] = {}
	if args.json:
		try:
			symbols, name_map = read_from_json(args.json)
		except Exception as e:
			print(f"[error] failed to read --json: {e}")
			sys.exit(2)
	else:
		symbols = load_symbols(args)
		name_map = read_name_mapping(args.names)

	if not symbols:
		print('[error] no symbols provided. Use --json or --symbols/--file')
		sys.exit(2)

	print(f"[info] base: {args.base_url}, count: {len(symbols)}, force: {args.force}, concurrency: {args.concurrency}")
	os.makedirs(args.out_dir, exist_ok=True)

	results: List[Dict[str, str]] = []
	def _worker(sym: str) -> Dict[str, str]:
		try:
			name = name_map.get(sym, '')
			return process_one(sym, name, args.base_url, args.out_dir, args.force, args.poll_timeout, args.poll_interval, args.req_timeout)
		except Exception:
			traceback.print_exc()
			return {"symbol": sym, "status": "exception"}

	with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, int(args.concurrency))) as executor:
		futures = [executor.submit(_worker, s) for s in symbols]
		for fut in concurrent.futures.as_completed(futures):
			results.append(fut.result())

	# 總結
	ok_cnt = sum(1 for r in results if r.get('status') in ('found', 'generated'))
	print(f"[done] success: {ok_cnt}/{len(symbols)}")
	# 輸出結果 JSON 方便後處理
	summary_path = os.path.join(args.out_dir, 'summary.json')
	with open(summary_path, 'w', encoding='utf-8') as f:
		json.dump(results, f, ensure_ascii=False, indent=2)
	print(f"[info] summary: {summary_path}")


if __name__ == '__main__':
	main() 