"use client";

import { ArrowLeft, Check, Copy, FlaskConical, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { REAGENT_CATALOG, type ReagentCatalogItem } from "@/lib/reagentCatalog";

const DISPLAY_CATEGORY_MAP: Record<ReagentCatalogItem["category"], string> = {
	TOC: "TOC",
	TN: "TN",
	TP: "TP",
	Phenol: "Phenol",
	중금속: "중금속",
	BIO: "생물감시",
	공통표준: "공통 표준용액",
};

const DISPLAY_ORDER = [
	"TOC",
	"TN",
	"TP",
	"Phenol",
	"중금속",
	"생물감시",
	"공통 표준용액",
];

const CATEGORY_BADGE_CLASS: Record<string, string> = {
	TOC: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
	TN: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
	TP: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
	Phenol: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
	중금속: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
	생물감시: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
	"공통 표준용액":
		"bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20",
};

export default function ReagentHwpCopyPage() {
	const [category, setCategory] = useState("전체");
	const [searchQuery, setSearchQuery] = useState("");
	const [copied, setCopied] = useState(false);

	const rows = useMemo(() => {
		const map = new Map<string, ReagentCatalogItem[]>();
		for (const item of REAGENT_CATALOG) {
			const cat = DISPLAY_CATEGORY_MAP[item.category];
			const list = map.get(cat) ?? [];
			list.push(item);
			map.set(cat, list);
		}
		const ordered = DISPLAY_ORDER.filter(
			(c) => (map.get(c)?.length ?? 0) > 0,
		).map((c) => ({ category: c, items: map.get(c) ?? [] }));

		const filtered =
			category === "전체"
				? ordered
				: ordered.filter((g) => g.category === category);

		const allRows = filtered.flatMap((g) =>
			g.items.map((r) => ({
				category: g.category,
				manufacturer: r.manufacturer,
				equipment: r.equipmentTypes.filter((t) => t !== "COMMON").join(", "),
				name: r.name,
				steps: r.steps.join(" / "),
				usage: r.usage,
				caution: r.caution || "",
			})),
		);

		const q = searchQuery.trim().toLowerCase();
		if (!q) return allRows;
		return allRows.filter(
			(r) =>
				r.name.toLowerCase().includes(q) ||
				r.manufacturer.toLowerCase().includes(q) ||
				r.equipment.toLowerCase().includes(q) ||
				r.steps.toLowerCase().includes(q) ||
				r.caution.toLowerCase().includes(q),
		);
	}, [category, searchQuery]);

	const handleCopyTable = async () => {
		const headers = ["항목", "제조사/장비", "시약명", "조제법", "사용량", "비고"];
		const tsv = [
			headers.join("\t"),
			...rows.map((r) =>
				[
					r.category,
					r.equipment ? `${r.manufacturer} (${r.equipment})` : r.manufacturer,
					r.name,
					r.steps,
					r.usage,
					r.caution,
				]
					.map((v) => v.replace(/\t|\r?\n/g, " "))
					.join("\t"),
			),
		].join("\n");

		const esc = (s: string) =>
			s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
		const html = `<table border="1" style="border-collapse:collapse;font-family:'맑은 고딕',sans-serif;font-size:10pt;"><thead><tr>${headers
			.map(
				(h) =>
					`<th style="background:#f1f5f9;padding:4px 8px;text-align:center;">${esc(h)}</th>`,
			)
			.join("")}</tr></thead><tbody>${rows
			.map(
				(r) =>
					`<tr><td style="padding:4px 8px;">${esc(r.category)}</td><td style="padding:4px 8px;">${esc(
						r.equipment ? `${r.manufacturer} (${r.equipment})` : r.manufacturer,
					)}</td><td style="padding:4px 8px;">${esc(r.name)}</td><td style="padding:4px 8px;">${esc(r.steps)}</td><td style="padding:4px 8px;">${esc(r.usage)}</td><td style="padding:4px 8px;">${esc(r.caution)}</td></tr>`,
			)
			.join("")}</tbody></table>`;

		try {
			if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
				await navigator.clipboard.write([
					new ClipboardItem({
						"text/html": new Blob([html], { type: "text/html" }),
						"text/plain": new Blob([tsv], { type: "text/plain" }),
					}),
				]);
			} else {
				await navigator.clipboard.writeText(tsv);
			}
		} catch {
			await navigator.clipboard.writeText(tsv);
		}
		setCopied(true);
		setTimeout(() => setCopied(false), 1800);
	};

	return (
		<div className="fixed inset-0 lg:static h-[100dvh] overflow-hidden overscroll-none flex flex-col bg-[#f8fafc] dark:bg-[#09090b] text-[#0f172a] dark:text-[#f4f4f5] transition-colors">
			<header className="h-14 px-3 sm:px-4 lg:px-6 border-b border-[#d7dfe9] dark:border-[#2a2a32] bg-white/80 dark:bg-[#111115]/80 backdrop-blur-md flex items-center justify-between gap-2 shrink-0 z-20 transition-colors">
				<div className="flex items-center gap-2.5 min-w-0">
					<Link
						href="/dashboard"
						className="w-8 h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] hover:bg-black/5 dark:hover:bg-white/10 border border-[#d7dfe9] dark:border-[#2a2a32] flex items-center justify-center text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-all active:scale-95 shrink-0"
						aria-label="대시보드로 돌아가기"
					>
						<ArrowLeft size={16} />
					</Link>
					<div className="flex items-center gap-2 min-w-0">
						<div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[#2563eb] flex items-center justify-center shrink-0">
							<FlaskConical size={15} strokeWidth={2.4} />
						</div>
						<h1 className="text-sm font-bold text-[#0f172a] dark:text-white tracking-tight break-keep truncate">
							제조시약 주문
						</h1>
					</div>
				</div>

				<div className="flex items-center gap-1.5 shrink-0">
					<div className="flex items-center p-0.5 rounded-xl bg-[#f1f5f9] dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] text-[11px] font-bold">
						<Link
							href="/reagents"
							className="px-2.5 py-1 rounded-lg text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-colors"
						>
							25년
						</Link>
						<Link
							href="/reagents/2026"
							className="px-2.5 py-1 rounded-lg text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-colors"
						>
							26년
						</Link>
						<span className="hidden lg:pointer-fine:inline-block px-2.5 py-1 rounded-lg bg-white dark:bg-[#2563eb] text-[#0f172a] dark:text-white shadow-2xs">
							한글복사
						</span>
					</div>
					<ThemeToggle />
				</div>
			</header>

			<div className="flex-1 min-h-0 flex flex-col px-3 py-3 sm:px-6 max-w-7xl mx-auto w-full gap-3">
				<div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
					<div className="flex flex-wrap gap-1">
						{["전체", ...DISPLAY_ORDER].map((cat) => (
							<button
								key={cat}
								type="button"
								onClick={() => setCategory(cat)}
								className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
									category === cat
										? "bg-[#2563eb] text-white border-[#2563eb]"
										: "bg-white dark:bg-[#111115] text-[#64748b] dark:text-[#a1a1aa] border-[#d7dfe9] dark:border-[#2a2a32] hover:text-[#0f172a] dark:hover:text-white"
								}`}
							>
								{cat}
							</button>
						))}
					</div>

					<div className="flex items-center gap-2 shrink-0">
						<div className="relative">
							<Search
								size={13}
								className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8] pointer-events-none"
							/>
							<input
								type="text"
								value={searchQuery}
								onChange={(e) => setSearchQuery(e.target.value)}
								placeholder="시약명·장비 검색"
								className="h-8 w-44 sm:w-52 pl-8 pr-2.5 rounded-lg bg-white dark:bg-[#111115] border border-[#d7dfe9] dark:border-[#2a2a32] text-xs text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] outline-none focus:border-[#2563eb]"
							/>
						</div>
						<button
							type="button"
							onClick={handleCopyTable}
							className="h-8 px-3 rounded-lg bg-[#2563eb] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-blue-700 cursor-pointer shrink-0 transition-colors"
						>
							{copied ? <Check size={13} /> : <Copy size={13} />}
							{copied
								? "복사 완료 (한글에 Ctrl+V)"
								: `표 복사 (${rows.length}종)`}
						</button>
					</div>
				</div>

				<div className="flex-1 min-h-0 overflow-auto rounded-xl border border-[#d7dfe9] dark:border-[#2a2a32] bg-white dark:bg-[#111115]">
					<table className="w-full table-fixed border-collapse text-xs">
						<colgroup>
							<col className="w-[9%]" />
							<col className="w-[20%]" />
							<col className="w-[17%]" />
							<col className="w-[33%]" />
							<col className="w-[9%]" />
							<col className="w-[12%]" />
						</colgroup>
						<thead className="sticky top-0 z-10 bg-[#f1f5f9] dark:bg-[#16161c] shadow-[0_1px_0_rgba(215,223,233,1)] dark:shadow-[0_1px_0_rgba(42,42,50,1)]">
							<tr>
								<th className="px-3 py-2.5 text-left font-bold whitespace-nowrap">
									항목
								</th>
								<th className="px-3 py-2.5 text-left font-bold whitespace-nowrap">
									제조사 / 장비
								</th>
								<th className="px-3 py-2.5 text-left font-bold whitespace-nowrap">
									시약명
								</th>
								<th className="px-3 py-2.5 text-left font-bold">조제법</th>
								<th className="px-3 py-2.5 text-left font-bold whitespace-nowrap">
									사용량
								</th>
								<th className="px-3 py-2.5 text-left font-bold">비고</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-[#e2e8f0] dark:divide-[#22222a]">
							{rows.length === 0 ? (
								<tr>
									<td
										colSpan={6}
										className="px-4 py-12 text-center text-xs text-[#64748b] dark:text-[#a1a1aa]"
									>
										검색 조건에 맞는 시약이 없습니다.
									</td>
								</tr>
							) : (
								rows.map((row, idx) => (
									<tr
										key={`${row.category}-${row.name}-${idx}`}
										className="hover:bg-[#f8fafc] dark:hover:bg-white/[0.03] transition-colors align-top"
									>
										<td className="px-3 py-2.5 whitespace-nowrap">
											<span
												className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold border ${
													CATEGORY_BADGE_CLASS[row.category] ??
													"bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20"
												}`}
											>
												{row.category}
											</span>
										</td>
										<td className="px-3 py-2.5">
											<div className="font-semibold text-[#0f172a] dark:text-[#e4e4e7] leading-snug">
												{row.manufacturer}
											</div>
											{row.equipment && (
												<div className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] leading-snug mt-0.5 break-words">
													{row.equipment}
												</div>
											)}
										</td>
										<td className="px-3 py-2.5 font-bold text-[#0f172a] dark:text-white leading-snug break-keep">
											{row.name}
										</td>
										<td className="px-3 py-2.5 text-[#1e293b] dark:text-[#e4e4e7] leading-relaxed break-keep">
											{row.steps}
										</td>
										<td className="px-3 py-2.5 tabular-nums whitespace-nowrap text-[#475569] dark:text-[#a1a1aa]">
											{row.usage}
										</td>
										<td className="px-3 py-2.5 text-[11px] text-[#64748b] dark:text-[#a1a1aa] leading-snug break-keep">
											{row.caution}
										</td>
									</tr>
								))
							)}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	);
}
