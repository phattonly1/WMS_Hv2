"use client";

import { ArrowLeft, Check, Copy, FlaskConical } from "lucide-react";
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

export default function ReagentHwpCopyPage() {
	const [category, setCategory] = useState("전체");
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

		return filtered.flatMap((g) =>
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
	}, [category]);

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
						<span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#2563eb] text-[#0f172a] dark:text-white shadow-2xs">
							한글복사
						</span>
					</div>
					<ThemeToggle />
				</div>
			</header>

			<div className="flex-1 overflow-y-auto px-3 py-3 sm:px-4 max-w-5xl mx-auto w-full space-y-2.5 pb-10">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex flex-wrap gap-1">
						{["전체", ...DISPLAY_ORDER].map((cat) => (
							<button
								key={cat}
								type="button"
								onClick={() => setCategory(cat)}
								className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
									category === cat
										? "bg-[#2563eb] text-white border-[#2563eb]"
										: "bg-white dark:bg-[#111115] text-[#64748b] dark:text-[#a1a1aa] border-[#d7dfe9] dark:border-[#2a2a32]"
								}`}
							>
								{cat}
							</button>
						))}
					</div>
					<button
						type="button"
						onClick={handleCopyTable}
						className="h-8 px-3 rounded-lg bg-[#2563eb] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-blue-700 cursor-pointer shrink-0"
					>
						{copied ? <Check size={13} /> : <Copy size={13} />}
						{copied
							? "복사 완료 (한글에 Ctrl+V)"
							: `표 복사 (${rows.length}종)`}
					</button>
				</div>

				<div className="overflow-x-auto rounded-xl border border-[#d7dfe9] dark:border-[#2a2a32] bg-white dark:bg-[#111115]">
					<table className="w-full border-collapse text-[11.5px]">
						<thead className="bg-[#f1f5f9] dark:bg-[#16161c]">
							<tr className="border-b border-[#d7dfe9] dark:border-[#2a2a32]">
								<th className="px-2.5 py-2 text-left font-bold whitespace-nowrap">
									항목
								</th>
								<th className="px-2.5 py-2 text-left font-bold whitespace-nowrap">
									제조사/장비
								</th>
								<th className="px-2.5 py-2 text-left font-bold whitespace-nowrap">
									시약명
								</th>
								<th className="px-2.5 py-2 text-left font-bold">조제법</th>
								<th className="px-2.5 py-2 text-left font-bold whitespace-nowrap">
									사용량
								</th>
								<th className="px-2.5 py-2 text-left font-bold">비고</th>
							</tr>
						</thead>
						<tbody>
							{rows.map((row, idx) => (
								<tr
									key={`${row.category}-${row.name}-${idx}`}
									className="border-b border-[#e2e8f0] dark:border-[#22222a]"
								>
									<td className="px-2.5 py-1.5 font-bold whitespace-nowrap">
										{row.category}
									</td>
									<td className="px-2.5 py-1.5 text-[#64748b] dark:text-[#a1a1aa] whitespace-nowrap">
										{row.equipment
											? `${row.manufacturer} (${row.equipment})`
											: row.manufacturer}
									</td>
									<td className="px-2.5 py-1.5 font-bold whitespace-nowrap">
										{row.name}
									</td>
									<td className="px-2.5 py-1.5">{row.steps}</td>
									<td className="px-2.5 py-1.5 whitespace-nowrap">
										{row.usage}
									</td>
									<td className="px-2.5 py-1.5 text-[#64748b] dark:text-[#a1a1aa]">
										{row.caution}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	);
}
