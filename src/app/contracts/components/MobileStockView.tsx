"use client";

import { ArrowLeft, CloudUpload, Minus, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
	type ConsumableItem,
	type HandoverPlanState,
	isDiscontinuedItem,
	MANUFACTURER_BADGE,
	MANUFACTURERS,
	type PlanLineEntry,
	parseBaseQty,
} from "../types";

interface MobileStockViewProps {
	items: ConsumableItem[];
	plan: HandoverPlanState | null;
	loading: boolean;
	isSavingDb: boolean;
	onUpdateEntry: (id: number, patch: Partial<PlanLineEntry>) => void;
	onSaveToDb: () => void;
}

export default function MobileStockView({
	items,
	plan,
	loading,
	isSavingDb,
	onUpdateEntry,
	onSaveToDb,
}: MobileStockViewProps) {
	const [selectedMfg, setSelectedMfg] = useState<string>("전체");
	const [query, setQuery] = useState("");
	const [onlySelected, setOnlySelected] = useState(true);

	const filtered = useMemo(() => {
		if (!plan) return [];
		const q = query.trim().toLowerCase();
		return items
			.filter((item) => {
				if (isDiscontinuedItem(item)) return false;
				const entry = plan.entries[item.id];
				if (onlySelected && !entry?.selected) return false;
				if (selectedMfg !== "전체" && item.manufacturer !== selectedMfg)
					return false;
				if (q) {
					const hay =
						`${item.name} ${item.partNumber} ${item.model} ${item.manufacturer}`.toLowerCase();
					if (!hay.includes(q)) return false;
				}
				return true;
			})
			.sort((a, b) => {
				const mA = (MANUFACTURERS as readonly string[]).indexOf(a.manufacturer);
				const mB = (MANUFACTURERS as readonly string[]).indexOf(b.manufacturer);
				if (mA !== mB) return (mA === -1 ? 99 : mA) - (mB === -1 ? 99 : mB);
				if (
					(a.manufacturer === "HSKorea" || a.manufacturer === "YSI") &&
					a.manufacturer === b.manufacturer
				) {
					const pnA = a.partNumber?.trim() || "";
					const pnB = b.partNumber?.trim() || "";
					if (pnA && pnB) {
						const cmp = pnA.localeCompare(pnB, "en", { numeric: true });
						if (cmp !== 0) return cmp;
					}
				}
				return a.id - b.id;
			});
	}, [items, plan, selectedMfg, query, onlySelected]);

	return (
		<div className="min-h-dvh [scrollbar-gutter:stable] bg-[#f8fafc] dark:bg-[#09090b] text-[#0f172a] dark:text-[#f4f4f5] flex flex-col">
			{/* 상단 컴팩트 고정 헤더 */}
			<header className="sticky top-0 z-30 bg-white/95 dark:bg-[#111115]/95 backdrop-blur border-b border-[#e2e8f0] dark:border-[#222228] px-3 py-2 space-y-1.5">
				<div className="flex items-center justify-between gap-2">
					<div className="flex items-center gap-2 min-w-0">
						<Link
							href="/"
							className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] text-[#475569] dark:text-[#a1a1aa]"
							aria-label="홈으로"
						>
							<ArrowLeft size={15} />
						</Link>
						<h1 className="text-sm font-extrabold tracking-tight truncate">
							재고 파악
						</h1>
						<span className="text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa] tabular-nums">
							{filtered.length}종
						</span>
					</div>
					<button
						type="button"
						onClick={onSaveToDb}
						disabled={!plan || isSavingDb}
						className="h-7 px-2.5 rounded-lg bg-[#059669] active:scale-95 text-white text-[11px] font-bold inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
					>
						<CloudUpload size={13} />
						<span>{isSavingDb ? "저장 중" : "DB 저장"}</span>
					</button>
				</div>

				{/* 검색 + 선정 토글 */}
				<div className="flex items-center gap-1.5">
					<div className="relative flex-1">
						<Search
							size={13}
							className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]"
						/>
						<input
							type="text"
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							placeholder="품명 · P/N · 장비 검색"
							className="h-8 w-full rounded-lg border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] pl-7 pr-6 text-xs text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] focus:border-[#2563eb] focus:outline-none"
						/>
						{query && (
							<button
								type="button"
								onClick={() => setQuery("")}
								className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94a3b8]"
								aria-label="지우기"
							>
								<X size={13} />
							</button>
						)}
					</div>
					<button
						type="button"
						onClick={() => setOnlySelected((prev) => !prev)}
						className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold whitespace-nowrap ${
							onlySelected
								? "bg-[#2563eb]/15 border-[#2563eb]/40 text-[#2563eb] dark:text-[#60a5fa]"
								: "bg-[#f8fafc] dark:bg-[#16161c] border-[#e2e8f0] dark:border-[#222228] text-[#64748b] dark:text-[#a1a1aa]"
						}`}
					>
						{onlySelected ? "선정만" : "전체"}
					</button>
				</div>

				{/* 제조사 칩 */}
				<div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
					{MANUFACTURERS.map((mfg) => {
						const active = selectedMfg === mfg;
						return (
							<button
								key={mfg}
								type="button"
								onClick={() => setSelectedMfg(mfg)}
								className={`h-6 px-2 rounded-md text-[11px] font-bold whitespace-nowrap shrink-0 border ${
									active
										? "bg-[#2563eb] border-[#2563eb] text-white"
										: "bg-[#f1f5f9] dark:bg-[#16161c] border-[#e2e8f0] dark:border-[#222228] text-[#475569] dark:text-[#a1a1aa]"
								}`}
							>
								{mfg}
							</button>
						);
					})}
				</div>
			</header>

			{/* 컴팩트 2줄 리스트 */}
			<main className="flex-1 pb-12">
				{loading || !plan ? (
					<div className="py-16 text-center text-xs text-[#64748b]">
						불러오는 중...
					</div>
				) : filtered.length === 0 ? (
					<div className="py-16 text-center text-xs text-[#64748b]">
						표시할 품목이 없습니다.
					</div>
				) : (
					<div className="divide-y divide-[#e2e8f0] dark:divide-[#1f1f25] bg-white dark:bg-[#111115]">
						{filtered.map((item) => {
							const entry = plan.entries[item.id] ?? {
								selected: false,
								qty: parseBaseQty(item.baseQty),
								memo: "",
							};
							const stockQty = entry.stockQty ?? 0;
							const expectedQty = entry.expectedQty ?? entry.qty + stockQty;
							const contractQty = entry.qty;
							const badgeClass =
								MANUFACTURER_BADGE[item.manufacturer] ??
								"bg-[#64748b]/15 text-[#475569] dark:text-[#94a3b8] border-[#64748b]/30";

							const setStock = (nextStock: number) => {
								const safeStock = Math.max(0, nextStock);
								onUpdateEntry(item.id, {
									expectedQty,
									stockQty: safeStock,
									qty: Math.max(0, expectedQty - safeStock),
								});
							};

							const setExpected = (nextExp: number) => {
								const safeExp = Math.max(0, nextExp);
								const nextContract = Math.max(0, safeExp - stockQty);
								onUpdateEntry(item.id, {
									selected: nextContract > 0 ? true : entry.selected,
									expectedQty: safeExp,
									stockQty,
									qty: nextContract,
								});
							};

							return (
								<div key={item.id} className="px-3 py-2 space-y-1.5">
									{/* 1줄: 제조사 + P/N + 품명 (고정 높이 h-5로 한/영 줄높이 통일) */}
									<div className="flex h-5 items-center gap-1.5 min-w-0">
										<span
											className={`inline-flex h-4 items-center rounded border px-1 text-[10px] font-bold leading-none shrink-0 ${badgeClass}`}
										>
											{item.manufacturer}
										</span>
										{item.partNumber && (
											<span className="tabular-nums text-[11px] font-bold leading-5 text-[#0284c7] dark:text-[#38bdf8] shrink-0">
												[{item.partNumber}]
											</span>
										)}
										<span className="text-xs font-bold leading-5 text-[#0f172a] dark:text-white truncate">
											{item.name}
										</span>
									</div>

									{/* 2줄: 예상 - 재고 = 계약 (고정 높이 h-7) */}
									<div className="flex h-7 items-center justify-between gap-2 text-[11px]">
										<div className="flex items-center gap-1.5">
											<span className="text-[#64748b] dark:text-[#a1a1aa]">
												예상
											</span>
											<input
												type="text"
												inputMode="numeric"
												value={expectedQty}
												onChange={(e) => {
													const c = e.target.value.replace(/[^0-9]/g, "");
													setExpected(c ? Number.parseInt(c, 10) : 0);
												}}
												aria-label={`${item.name} 예상량`}
												className="h-7 w-10 rounded-md border border-[#e2e8f0] dark:border-[#27272a] bg-[#f8fafc] dark:bg-[#09090b] text-center tabular-nums text-xs font-bold text-[#0f172a] dark:text-white focus:border-[#2563eb] focus:outline-none"
											/>
											<span className="text-[#94a3b8] font-bold">−</span>
											<span className="text-[#d97706] dark:text-[#fbbf24] font-semibold">
												재고
											</span>
											<div className="inline-flex items-center rounded-md border border-[#f59e0b]/40 bg-[#fffbeb] dark:bg-[#f59e0b]/10">
												<button
													type="button"
													onClick={() => setStock(stockQty - 1)}
													aria-label="재고 감소"
													className="inline-flex h-7 w-7 items-center justify-center text-[#b45309] dark:text-[#fbbf24] active:scale-90"
												>
													<Minus size={12} />
												</button>
												<input
													type="text"
													inputMode="numeric"
													value={stockQty}
													onChange={(e) => {
														const c = e.target.value.replace(/[^0-9]/g, "");
														setStock(c ? Number.parseInt(c, 10) : 0);
													}}
													aria-label={`${item.name} 재고량`}
													className="h-7 w-9 bg-transparent text-center tabular-nums text-xs font-extrabold text-[#b45309] dark:text-[#fbbf24] focus:outline-none"
												/>
												<button
													type="button"
													onClick={() => setStock(stockQty + 1)}
													aria-label="재고 증가"
													className="inline-flex h-7 w-7 items-center justify-center text-[#b45309] dark:text-[#fbbf24] active:scale-90"
												>
													<Plus size={12} />
												</button>
											</div>
										</div>

										<span className="tabular-nums text-xs font-extrabold text-[#2563eb] dark:text-[#60a5fa] whitespace-nowrap">
											계약 {contractQty}
											<span className="ml-0.5 text-[10px] font-medium opacity-75">
												{item.unit}
											</span>
										</span>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</main>
		</div>
	);
}
