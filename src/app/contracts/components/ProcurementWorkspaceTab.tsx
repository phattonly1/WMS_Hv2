"use client";

import {
	AlertCircle,
	ArrowDown,
	ArrowUp,
	ArrowUpDown,
	BookOpen,
	CheckSquare,
	FilterX,
	Pencil,
	Plus,
	Search,
	Square,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
	type BomPartItem,
	type ConsumableItem,
	formatWon,
	type HandoverPlanState,
	isDiscontinuedItem,
	MANUFACTURER_BADGE,
	PART_GROUPS,
	type PlanLineEntry,
	parseBaseQty,
	resolveBudgetAccount,
	resolveUnitPrice,
	splitModels,
} from "../types";

export type ListScopeFilter =
	| "all"
	| "selected"
	| "unselected"
	| "priced"
	| "unpriced";

type SortKey = "default" | "name" | "price" | "contract" | "spent";
type SortDir = "asc" | "desc";

/** 4개 장비군 묶음 정의 (일반항목 / TOC·TN·TP / 생물독성 / 기타) */
const MFG_GROUPS: Array<{
	id: string;
	title: string;
	wrapClass: string;
	activeBtnClass: string;
	items: readonly string[];
}> = [
	{
		id: "general",
		title: "일반항목",
		wrapClass:
			"border-[#06b6d4]/35 bg-[#06b6d4]/5 dark:border-[#06b6d4]/30 dark:bg-[#06b6d4]/5",
		activeBtnClass: "bg-[#0891b2] text-white shadow-xs",
		items: ["YSI", "기술과환경"],
	},
	{
		id: "main-analyzers",
		title: "TOC · TN · TP",
		wrapClass:
			"border-[#2563eb]/35 bg-[#2563eb]/5 dark:border-[#2563eb]/35 dark:bg-[#2563eb]/10",
		activeBtnClass: "bg-[#2563eb] text-white shadow-xs",
		items: ["HSKorea", "백년기술", "시마즈", "BL프로세스"],
	},
	{
		id: "biotox",
		title: "생물독성(독점)",
		wrapClass:
			"border-[#f59e0b]/40 bg-[#f59e0b]/5 dark:border-[#f59e0b]/35 dark:bg-[#f59e0b]/10",
		activeBtnClass: "bg-[#d97706] text-white shadow-xs",
		items: ["EasyChem", "iTOX"],
	},
	{
		id: "others",
		title: "기타 · 소규모 · 부대",
		wrapClass:
			"border-[#cbd5e1] bg-[#f8fafc] dark:border-[#27272f] dark:bg-[#141419]",
		activeBtnClass: "bg-[#334155] dark:bg-[#3f3f46] text-white shadow-xs",
		items: [
			"KNR",
			"제이엠이엔비",
			"새론이엔아이",
			"티아이시스템",
			"스펙스",
			"펌프",
		],
	},
];

/** 4개 묶음 기준 제조사 기본 정렬 순서 */
const MFG_SORT_ORDER: Record<string, number> = {
	YSI: 1,
	기술과환경: 2,
	HSKorea: 3,
	백년기술: 4,
	시마즈: 5,
	BL프로세스: 6,
	EasyChem: 7,
	iTOX: 8,
	KNR: 9,
	제이엠이엔비: 10,
	새론이엔아이: 11,
	티아이시스템: 12,
	스펙스: 13,
	펌프: 14,
};

interface ProcurementWorkspaceTabProps {
	items: ConsumableItem[];
	plan: HandoverPlanState;
	altPartMap: Record<string, BomPartItem[]>;
	selectedMfg: string;
	onSelectMfg: (mfg: string) => void;
	selectedGroup: string;
	onSelectGroup: (grp: string) => void;
	selectedModel: string;
	onSelectModel: (model: string) => void;
	scopeFilter: ListScopeFilter;
	onChangeScopeFilter: (scope: ListScopeFilter) => void;
	query: string;
	onChangeQuery: (q: string) => void;
	onUpdateEntry: (id: number, patch: Partial<PlanLineEntry>) => void;
	onBulkToggleFiltered: (filteredIds: number[], select: boolean) => void;
	onJumpToBomPart: (model: string, partCode: string) => void;
	onAddMasterItem?: () => void;
	onEditMasterItem?: (item: ConsumableItem) => void;
}

export default function ProcurementWorkspaceTab({
	items,
	plan,
	altPartMap,
	selectedMfg,
	onSelectMfg,
	selectedGroup,
	onSelectGroup,
	selectedModel,
	onSelectModel,
	scopeFilter,
	onChangeScopeFilter,
	query,
	onChangeQuery,
	onUpdateEntry,
	onBulkToggleFiltered,
	onJumpToBomPart,
	onAddMasterItem,
	onEditMasterItem,
}: ProcurementWorkspaceTabProps) {
	const [sortKey, setSortKey] = useState<SortKey>("default");
	const [sortDir, setSortDir] = useState<SortDir>("desc");

	const handleToggleSort = (nextKey: Exclude<SortKey, "default">) => {
		if (sortKey !== nextKey) {
			setSortKey(nextKey);
			setSortDir(nextKey === "name" ? "asc" : "desc");
			return;
		}
		const firstDir: SortDir = nextKey === "name" ? "asc" : "desc";
		if (sortDir === firstDir) {
			setSortDir(firstDir === "asc" ? "desc" : "asc");
		} else {
			setSortKey("default");
		}
	};

	const renderSortIcon = (key: Exclude<SortKey, "default">) => {
		if (sortKey !== key) {
			return <ArrowUpDown size={11} className="opacity-40" />;
		}
		return sortDir === "asc" ? (
			<ArrowUp size={11} className="text-[#2563eb] dark:text-[#60a5fa]" />
		) : (
			<ArrowDown size={11} className="text-[#2563eb] dark:text-[#60a5fa]" />
		);
	};

	const filtered = useMemo(() => {
		const q = query.trim().toLowerCase();
		const matched = items.filter((item) => {
			if (selectedMfg !== "전체" && item.manufacturer !== selectedMfg) {
				return false;
			}
			if (selectedGroup !== "전체" && item.partGroup !== selectedGroup) {
				return false;
			}
			if (selectedModel !== "전체") {
				const itemModels = splitModels(item.model);
				if (!itemModels.includes(selectedModel)) return false;
			}

			const entry = plan.entries[item.id];
			const isSelected = Boolean(entry?.selected);
			const { price } = resolveUnitPrice(item, entry);
			const bid =
				entry?.bidPrice !== undefined
					? entry.bidPrice
					: (item.bidPrice ?? null);
			const hasPrice = bid !== null || price !== null;

			if (scopeFilter === "selected" && !isSelected) return false;
			if (scopeFilter === "unselected" && isSelected) return false;
			if (scopeFilter === "priced" && !hasPrice) return false;
			if (scopeFilter === "unpriced" && hasPrice) return false;

			if (!q) return true;
			const altMatches = item.partNumber
				? (altPartMap[item.partNumber] ?? []).some((b) =>
						b.altPart?.toLowerCase().includes(q),
					)
				: false;

			return (
				item.name.toLowerCase().includes(q) ||
				item.partNumber.toLowerCase().includes(q) ||
				item.model.toLowerCase().includes(q) ||
				item.spec.toLowerCase().includes(q) ||
				item.category.toLowerCase().includes(q) ||
				item.note.toLowerCase().includes(q) ||
				(entry?.memo ?? "").toLowerCase().includes(q) ||
				altMatches
			);
		});

		const getEffectivePrice = (item: ConsumableItem): number | null => {
			const entry = plan.entries[item.id];
			const { price } = resolveUnitPrice(item, entry);
			const bid =
				entry?.bidPrice !== undefined
					? entry.bidPrice
					: (item.bidPrice ?? null);
			return bid !== null ? bid : price;
		};

		const getContractAmt = (item: ConsumableItem): number => {
			const entry = plan.entries[item.id];
			if (!entry?.selected) return 0;
			const p = getEffectivePrice(item);
			return p !== null ? p * (entry.qty ?? parseBaseQty(item.baseQty)) : 0;
		};

		const getSpentAmt = (item: ConsumableItem): number => {
			const entry = plan.entries[item.id];
			const p = getEffectivePrice(item);
			const qSum =
				(entry?.q1Qty ?? 0) + (entry?.q2Qty ?? 0) + (entry?.q3Qty ?? 0);
			return p !== null ? p * qSum : 0;
		};

		const getDefaultTier = (item: ConsumableItem): number => {
			const hasPrice = getEffectivePrice(item) !== null;
			return hasPrice ? 0 : 1;
		};

		const dirMul = sortDir === "asc" ? 1 : -1;
		return [...matched].sort((a, b) => {
			if (sortKey === "name") {
				const cmp = a.name.localeCompare(b.name, "ko-KR");
				return cmp !== 0 ? cmp * dirMul : a.id - b.id;
			}
			if (sortKey === "price") {
				const pa = getEffectivePrice(a) ?? -1;
				const pb = getEffectivePrice(b) ?? -1;
				return pa !== pb ? (pa - pb) * dirMul : a.id - b.id;
			}
			if (sortKey === "contract") {
				const ca = getContractAmt(a);
				const cb = getContractAmt(b);
				return ca !== cb ? (ca - cb) * dirMul : a.id - b.id;
			}
			if (sortKey === "spent") {
				const sa = getSpentAmt(a);
				const sb = getSpentAmt(b);
				return sa !== sb ? (sa - sb) * dirMul : a.id - b.id;
			}
			// 기본 정렬: 통합 현황 제조사 순 → (HSKorea·YSI는 부품번호 순, 그 외는 단가확정 우선) → ID 순
			const mfgA = MFG_SORT_ORDER[a.manufacturer] ?? 99;
			const mfgB = MFG_SORT_ORDER[b.manufacturer] ?? 99;
			if (mfgA !== mfgB) return mfgA - mfgB;
			if (
				(a.manufacturer === "HSKorea" || a.manufacturer === "YSI") &&
				a.manufacturer === b.manufacturer
			) {
				const pnA = a.partNumber?.trim() || "";
				const pnB = b.partNumber?.trim() || "";
				if (pnA && !pnB) return -1;
				if (!pnA && pnB) return 1;
				if (pnA && pnB) {
					const cmp = pnA.localeCompare(pnB, "en", { numeric: true });
					if (cmp !== 0) return cmp;
				}
				return a.id - b.id;
			}
			if (a.manufacturer === "펌프" && b.manufacturer === "펌프") {
				const pumpOrder = [
					"TS40/13",
					"PD-H953M",
					"PD-1505I",
					"PD-2205I",
					"IPCH-0333N",
					"PDU-550IL",
				];
				const ia = pumpOrder.indexOf(a.partNumber);
				const ib = pumpOrder.indexOf(b.partNumber);
				if (ia !== ib) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
			}
			const tierA = getDefaultTier(a);
			const tierB = getDefaultTier(b);
			if (tierA !== tierB) return tierA - tierB;
			return a.id - b.id;
		});
	}, [
		items,
		selectedMfg,
		selectedGroup,
		selectedModel,
		scopeFilter,
		query,
		plan.entries,
		altPartMap,
		sortKey,
		sortDir,
	]);

	const filteredSummary = useMemo(() => {
		let selCount = 0;
		let selWon = 0;
		for (const item of filtered) {
			const entry = plan.entries[item.id];
			if (!entry?.selected) continue;
			selCount++;
			const { price } = resolveUnitPrice(item, entry);
			if (price !== null) {
				selWon += price * (entry.qty ?? parseBaseQty(item.baseQty));
			}
		}
		return { selCount, selWon };
	}, [filtered, plan.entries]);

	const allFilteredSelected =
		filtered.length > 0 &&
		filtered.every((item) => Boolean(plan.entries[item.id]?.selected));

	const hasActiveFilters =
		selectedMfg !== "전체" ||
		selectedGroup !== "전체" ||
		selectedModel !== "전체" ||
		scopeFilter !== "all" ||
		query.trim() !== "";

	return (
		<section className="rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] shadow-sm">
			{/* 헤더 바로 아래 고정(sticky) 2줄 컴팩트 필터 바 (불투명 배경 + 상단 코너 마스킹으로 뒤 비침 차단) */}
			<div className="sticky top-14 z-20 -mx-px -mt-px before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-4 before:bg-[#f8fafc] dark:before:bg-[#09090b] before:-z-10">
				<div className="rounded-t-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] px-3.5 py-2.5 text-xs space-y-2">
					{/* 1줄: 일괄 선택 + 검색창 + 상태 필터 + 부품 구분 칩 + 선택 합계 */}
					<div className="flex items-center justify-between gap-2 overflow-x-auto scrollbar-hide">
						<div className="flex items-center gap-1.5 flex-1 min-w-0">
							<button
								type="button"
								onClick={() =>
									onBulkToggleFiltered(
										filtered.map((f) => f.id),
										!allFilteredSelected,
									)
								}
								disabled={filtered.length === 0}
								className="inline-flex h-7 w-[108px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#cbd5e1] dark:border-[#27272a] bg-[#f8fafc] dark:bg-[#16161c] px-2 text-[11px] font-bold text-[#0f172a] dark:text-[#f4f4f5] hover:border-[#2563eb] disabled:opacity-50 whitespace-nowrap"
							>
								{allFilteredSelected ? (
									<CheckSquare size={13} className="shrink-0 text-[#2563eb]" />
								) : (
									<Square size={13} className="shrink-0 text-[#64748b]" />
								)}
								<span className="tabular-nums">
									{filtered.length}건{" "}
									{allFilteredSelected ? "전체해제" : "일괄선택"}
								</span>
							</button>

							<div className="relative w-40 xl:w-48 shrink-0">
								<Search
									size={12}
									className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]"
								/>
								<input
									type="text"
									value={query}
									onChange={(e) => onChangeQuery(e.target.value)}
									placeholder="품명·코드·규격 검색..."
									className="h-7 w-full rounded-lg border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] pl-7 pr-2 text-[11px] text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] dark:placeholder:text-[#71717a] focus:border-[#2563eb] focus:outline-none"
								/>
							</div>

							{/* 선택/단가 상태 세그먼트 */}
							<div className="flex items-center gap-0.5 rounded-lg bg-[#f1f5f9] dark:bg-[#09090b] p-0.5 border border-[#e2e8f0] dark:border-[#222228]">
								{(
									[
										["all", "전체"],
										["selected", "선택됨"],
										["unselected", "미선택"],
										["unpriced", "단가없음"],
									] as const
								).map(([val, label]) => (
									<button
										key={val}
										type="button"
										onClick={() => onChangeScopeFilter(val)}
										className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
											scopeFilter === val
												? "bg-white dark:bg-[#16161c] text-[#2563eb] dark:text-[#60a5fa] shadow-xs"
												: "text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white"
										}`}
									>
										{label}
									</button>
								))}
							</div>

							{/* 구분 칩 (1줄 우측 여백에 통합해 3줄→2줄로 압축) */}
							<div className="flex items-center gap-0.5 rounded-lg bg-[#f1f5f9] dark:bg-[#09090b] p-0.5 border border-[#e2e8f0] dark:border-[#222228]">
								{PART_GROUPS.map((g) => {
									const active = selectedGroup === g;
									const shortLabel =
										g === "전체"
											? "구분전체"
											: g === "제어/보드부"
												? "보드부"
												: g === "브로셔(참고)"
													? "브로셔"
													: g;
									return (
										<button
											key={g}
											type="button"
											onClick={() => onSelectGroup(g)}
											className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
												active
													? "bg-white dark:bg-[#16161c] text-[#0284c7] dark:text-[#38bdf8] shadow-xs"
													: "text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white"
											}`}
										>
											{shortLabel}
										</button>
									);
								})}
							</div>

							<button
								type="button"
								onClick={() => {
									onSelectMfg("전체");
									onSelectGroup("전체");
									onSelectModel("전체");
									onChangeScopeFilter("all");
									onChangeQuery("");
								}}
								disabled={!hasActiveFilters}
								className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[#f43f5e] dark:text-[#f87171] hover:bg-[#f43f5e]/10 whitespace-nowrap transition-opacity ${
									hasActiveFilters
										? "opacity-100"
										: "opacity-0 pointer-events-none"
								}`}
							>
								<FilterX size={12} />
								<span>초기화</span>
							</button>
							{onAddMasterItem && (
								<button
									type="button"
									onClick={onAddMasterItem}
									className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] px-2.5 text-[11px] font-bold text-white transition-colors whitespace-nowrap"
									title="단가 마스터에 신규 품목 추가"
								>
									<Plus size={12} />
									<span>품목 추가</span>
								</button>
							)}
						</div>

						<div className="tabular-nums text-[11px] font-bold text-[#2563eb] dark:text-[#60a5fa] shrink-0">
							선택됨 {filteredSummary.selCount}건 ·{" "}
							{filteredSummary.selWon === 0
								? "0원"
								: formatWon(filteredSummary.selWon)}
						</div>
					</div>

					{/* 2줄: 4개 장비군 묶음별 제조사 원클릭 필터 트랙 */}
					<div className="flex items-center gap-1.5 border-t border-dashed border-[#e2e8f0] dark:border-[#222228] pt-2 overflow-x-auto scrollbar-hide">
						<button
							type="button"
							onClick={() => onSelectMfg("전체")}
							className={`h-7 shrink-0 rounded-lg border px-2.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
								selectedMfg === "전체"
									? "border-[#2563eb] bg-[#2563eb] text-white shadow-xs"
									: "border-[#cbd5e1] dark:border-[#2e2e38] bg-[#f8fafc] dark:bg-[#18181f] text-[#334155] dark:text-[#e4e4e7] hover:border-[#2563eb]/60"
							}`}
						>
							전체
						</button>

						{MFG_GROUPS.map((grp) => (
							<div
								key={grp.id}
								title={grp.title}
								className={`flex h-7 shrink-0 items-center gap-0.5 rounded-lg border p-0.5 ${grp.wrapClass}`}
							>
								{grp.items.map((m) => {
									const active = selectedMfg === m;
									return (
										<button
											key={m}
											type="button"
											onClick={() => onSelectMfg(m)}
											className={`h-full rounded-md px-2 text-[11px] font-bold transition-colors whitespace-nowrap ${
												active
													? grp.activeBtnClass
													: grp.id === "others"
														? "text-[#64748b] dark:text-[#a1a1aa] hover:bg-white/70 dark:hover:bg-[#22222a] hover:text-[#0f172a] dark:hover:text-white"
														: "text-[#1e293b] dark:text-[#f4f4f5] hover:bg-white/80 dark:hover:bg-[#22222a]"
											}`}
										>
											{m}
										</button>
									);
								})}
							</div>
						))}
					</div>
				</div>
			</div>

			{/* 구매 산출 인터랙티브 테이블 (필터 바 하단에 빈틈 없이 일체형으로 틀고정) */}
			{filtered.length === 0 ? (
				<div className="h-64 flex flex-col items-center justify-center p-6 text-center text-xs text-[#64748b] dark:text-[#a1a1aa]">
					<p className="text-sm font-bold text-[#0f172a] dark:text-white mb-1">
						조건에 맞는 소모품이 없습니다
					</p>
					<p>상단 필터나 검색어를 변경해 주세요.</p>
				</div>
			) : (
				<div className="w-full">
					<table className="w-full table-fixed border-collapse text-left text-xs">
						<thead className="sticky top-[150px] z-10">
							<tr className="text-[11px] font-bold text-[#475569] dark:text-[#a1a1aa]">
								<th className="w-[46px] border-b border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#16161c] px-2 py-2.5 text-center whitespace-nowrap">
									선택
								</th>
								<th className="w-[156px] border-b border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#16161c] px-2.5 py-2.5 whitespace-nowrap">
									제조사 · 적용장비
								</th>
								<th className="border-b border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#16161c] px-2.5 py-2.5 whitespace-nowrap">
									<button
										type="button"
										onClick={() => handleToggleSort("name")}
										className="inline-flex items-center gap-1 hover:text-[#0f172a] dark:hover:text-white transition-colors"
									>
										<span>품명 · 규격 · 호환대체품</span>
										{renderSortIcon("name")}
									</button>
								</th>
								<th className="w-[122px] border-b border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#16161c] px-2 py-2.5 whitespace-nowrap text-right">
									<button
										type="button"
										onClick={() => handleToggleSort("price")}
										className="inline-flex items-center gap-1 hover:text-[#0f172a] dark:hover:text-white transition-colors"
									>
										<span>최초견적 / 입찰가</span>
										{renderSortIcon("price")}
									</button>
								</th>
								<th className="w-[132px] border-b border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#16161c] px-1.5 py-2.5 whitespace-nowrap text-center">
									예상 − 재고 = 계약
								</th>
								<th className="w-[148px] border-b border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#16161c] px-1.5 py-2.5 whitespace-nowrap text-center">
									기성량 (1차 · 2차 · 3차)
								</th>
								<th className="w-[126px] border-b border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#16161c] px-2 py-2.5 whitespace-nowrap text-right">
									<div className="inline-flex items-center gap-1.5">
										<button
											type="button"
											onClick={() => handleToggleSort("spent")}
											className="inline-flex items-center gap-0.5 hover:text-[#0f172a] dark:hover:text-white transition-colors"
										>
											<span>지출</span>
											{renderSortIcon("spent")}
										</button>
										<span className="opacity-40">/</span>
										<button
											type="button"
											onClick={() => handleToggleSort("contract")}
											className="inline-flex items-center gap-0.5 hover:text-[#0f172a] dark:hover:text-white transition-colors"
										>
											<span>계약액</span>
											{renderSortIcon("contract")}
										</button>
									</div>
								</th>
								<th className="w-[144px] border-b border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#16161c] px-2 py-2.5 whitespace-nowrap text-left">
									산출근거
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-[#e2e8f0] dark:divide-[#222228]/70">
							{filtered.map((item) => {
								const entry = plan.entries[item.id] ?? {
									selected: false,
									qty: parseBaseQty(item.baseQty),
									memo: "",
								};
								const isSelected = entry.selected;
								const { price } = resolveUnitPrice(item, entry);
								const resolvedBidPrice =
									entry.bidPrice !== undefined
										? entry.bidPrice
										: (item.bidPrice ?? null);
								const effectivePrice =
									resolvedBidPrice !== null ? resolvedBidPrice : price;
								const lineTotal =
									isSelected && effectivePrice !== null
										? effectivePrice * entry.qty
										: null;
								const q1 = entry.q1Qty ?? 0;
								const q2 = entry.q2Qty ?? 0;
								const q3 = entry.q3Qty ?? 0;
								const progressQty = q1 + q2 + q3;
								const spentTotal =
									effectivePrice !== null ? effectivePrice * progressQty : 0;

								const badgeClass =
									MANUFACTURER_BADGE[item.manufacturer] ??
									"bg-[#f1f5f9] dark:bg-[#222228] text-[#334155] dark:text-[#d4d4d8] border-[#cbd5e1] dark:border-[#3f3f46]";

								const bomMatches = item.partNumber
									? (altPartMap[item.partNumber] ?? [])
									: [];
								const altPartText = bomMatches.find((b) => b.altPart)?.altPart;
								const displaySpec =
									item.spec || bomMatches.find((b) => b.spec)?.spec || "";
								const bomModels = splitModels(item.model).filter((m) =>
									m.startsWith("HAT"),
								);

								return (
									<tr
										key={item.id}
										className={`transition-colors ${
											isSelected
												? "bg-[#eff6ff]/50 dark:bg-[#2563eb]/5 hover:bg-[#eff6ff] dark:hover:bg-[#16161c]"
												: "hover:bg-[#f8fafc] dark:hover:bg-[#16161c]"
										}`}
									>
										<td className="px-2 py-2 align-middle text-center">
											<button
												type="button"
												aria-label={`${item.name} 발주 포함 토글`}
												onClick={() =>
													onUpdateEntry(item.id, { selected: !isSelected })
												}
												className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#2563eb] dark:text-[#60a5fa] hover:bg-[#2563eb]/10"
											>
												{isSelected ? (
													<CheckSquare size={16} />
												) : (
													<Square
														size={16}
														className="text-[#94a3b8] dark:text-[#52525b]"
													/>
												)}
											</button>
										</td>

										<td className="px-2.5 py-2 align-middle max-w-44">
											<div className="flex items-center gap-1 flex-wrap">
												<span
													className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${badgeClass}`}
												>
													{item.manufacturer}
												</span>
												{(() => {
													const acct = resolveBudgetAccount(item, entry);
													const isMat = acct === "material";
													return (
														<button
															type="button"
															onClick={() =>
																onUpdateEntry(item.id, {
																	budgetAccount: isMat
																		? "maintenance"
																		: "material",
																})
															}
															title="클릭하여 시설장비유지비 ↔ 재료비 전환"
															className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap transition-colors ${
																isMat
																	? "bg-[#10b981]/15 text-[#059669] dark:text-[#34d399] border-[#10b981]/30 hover:bg-[#10b981]/25"
																	: "bg-[#f1f5f9] dark:bg-[#16161c] text-[#64748b] dark:text-[#a1a1aa] border-[#e2e8f0] dark:border-[#222228] hover:border-[#2563eb]/40"
															}`}
														>
															{isMat ? "재료비" : "유지비"}
														</button>
													);
												})()}
												<span className="text-[10px] font-medium text-[#64748b] dark:text-[#a1a1aa] whitespace-nowrap">
													{item.partGroup}
												</span>
											</div>
											{(() => {
												const models = splitModels(item.model);
												const first = models[0] ?? "-";
												const extra =
													models.length > 1 ? ` 외 ${models.length - 1}` : "";
												return (
													<div
														className="mt-1 tabular-nums text-[11px] font-semibold text-[#334155] dark:text-[#d4d4d8] whitespace-nowrap truncate"
														title={models.join(", ")}
													>
														{first}
														{extra && (
															<span className="text-[#64748b] dark:text-[#a1a1aa] font-normal">
																{extra}
															</span>
														)}
													</div>
												);
											})()}
										</td>

										<td className="px-2.5 py-2 align-middle">
											<div className="flex flex-wrap items-center gap-1.5">
												{item.partNumber && (
													<span className="tabular-nums text-[11px] font-bold text-[#0284c7] dark:text-[#38bdf8]">
														[{item.partNumber}]
													</span>
												)}
												<span className="text-xs font-bold text-[#0f172a] dark:text-white break-keep">
													{item.name}
												</span>
												{onEditMasterItem && (
													<button
														type="button"
														onClick={() => onEditMasterItem(item)}
														title="단가 마스터 품목 수정"
														aria-label={`${item.name} 마스터 수정`}
														className="inline-flex h-5 w-5 items-center justify-center rounded text-[#94a3b8] hover:bg-[#e2e8f0] dark:hover:bg-[#27272a] hover:text-[#2563eb] dark:hover:text-[#60a5fa] transition-colors shrink-0"
													>
														<Pencil size={11} />
													</button>
												)}
												{isDiscontinuedItem(item) && (
													<span className="rounded bg-[#ef4444]/15 border border-[#ef4444]/30 px-1.5 py-0.5 text-[10px] font-bold text-[#dc2626] dark:text-[#f87171] whitespace-nowrap">
														단종
													</span>
												)}
												{item.cycle && (
													<span className="rounded bg-[#f1f5f9] dark:bg-[#16161c] px-1.5 py-0.5 text-[10px] font-medium text-[#64748b] dark:text-[#a1a1aa] whitespace-nowrap">
														{item.cycle}
													</span>
												)}
												{item.manufacturer === "HSKorea" &&
													item.partNumber &&
													bomModels[0] && (
														<button
															type="button"
															onClick={() =>
																onJumpToBomPart(
																	bomModels[0] ?? "HATOX-2000",
																	item.partNumber,
																)
															}
															className="inline-flex items-center gap-0.5 rounded bg-[#2563eb]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#2563eb] dark:text-[#60a5fa] hover:bg-[#2563eb]/25 whitespace-nowrap"
														>
															<BookOpen size={10} />
															<span>도해</span>
														</button>
													)}
											</div>
											{(displaySpec || altPartText || item.note) && (
												<div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] min-w-0">
													{displaySpec && (
														<span
															className="min-w-0 max-w-full truncate text-[#64748b] dark:text-[#a1a1aa]"
															title={displaySpec}
														>
															{displaySpec}
														</span>
													)}
													{altPartText && (
														<span
															className="inline-flex min-w-0 max-w-full items-center rounded bg-[#10b981]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#059669] dark:text-[#34d399] truncate"
															title={`대체품: ${altPartText}`}
														>
															대체: {altPartText}
														</span>
													)}
												</div>
											)}
										</td>

										{/* 최초견적 / 산출내역서(입찰가) — 화살표 없음 */}
										<td className="px-2.5 py-2 align-middle text-right whitespace-nowrap">
											<div className="flex flex-col items-end gap-1">
												{item.price26 === null && item.price25 === null ? (
													<input
														type="text"
														inputMode="numeric"
														placeholder="최초견적"
														aria-label={`${item.name} 최초견적 단가`}
														value={
															entry.customPrice
																? entry.customPrice.toLocaleString("ko-KR")
																: ""
														}
														onChange={(e) => {
															const cleaned = e.target.value.replace(
																/[^0-9]/g,
																"",
															);
															onUpdateEntry(item.id, {
																customPrice: cleaned
																	? Number.parseInt(cleaned, 10)
																	: null,
															});
														}}
														className="h-7 w-24 rounded-md border border-[#cbd5e1] dark:border-[#27272a] bg-[#f8fafc] dark:bg-[#09090b] px-2 text-right tabular-nums text-[11px] text-[#0f172a] dark:text-white focus:border-[#2563eb] focus:outline-none"
													/>
												) : (
													<div className="tabular-nums text-xs font-bold text-[#0f172a] dark:text-white">
														{formatWon(item.price26 ?? item.price25)}
													</div>
												)}
												<input
													type="text"
													inputMode="numeric"
													placeholder="입찰가(낙찰)"
													aria-label={`${item.name} 산출내역서 입찰가`}
													value={
														resolvedBidPrice
															? resolvedBidPrice.toLocaleString("ko-KR")
															: ""
													}
													onChange={(e) => {
														const cleaned = e.target.value.replace(
															/[^0-9]/g,
															"",
														);
														onUpdateEntry(item.id, {
															bidPrice: cleaned
																? Number.parseInt(cleaned, 10)
																: null,
														});
													}}
													className="h-6 w-24 rounded-md border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] px-2 text-right tabular-nums text-[10px] font-semibold text-[#059669] dark:text-[#34d399] placeholder:text-[#94a3b8] dark:placeholder:text-[#52525b] focus:border-[#10b981] focus:outline-none"
												/>
											</div>
										</td>

										{/* 예상량 - 재고량 = 계약량 */}
										<td className="px-1.5 py-2 align-middle">
											{(() => {
												const stockQty = entry.stockQty ?? 0;
												const expectedQty =
													entry.expectedQty ?? entry.qty + stockQty;
												const contractQty = entry.qty;
												return (
													<div className="flex flex-col items-center gap-1">
														<div className="inline-flex items-center gap-1">
															<input
																type="text"
																inputMode="numeric"
																title="연간 예상 소요량"
																aria-label={`${item.name} 예상량`}
																placeholder="예상"
																value={expectedQty}
																onChange={(e) => {
																	const cleaned = e.target.value.replace(
																		/[^0-9]/g,
																		"",
																	);
																	const nextExp = cleaned
																		? Number.parseInt(cleaned, 10)
																		: 0;
																	const nextContract = Math.max(
																		0,
																		nextExp - stockQty,
																	);
																	onUpdateEntry(item.id, {
																		selected:
																			nextContract > 0 ? true : entry.selected,
																		expectedQty: nextExp,
																		stockQty,
																		qty: nextContract,
																	});
																}}
																className="h-7 w-12 rounded-md border border-[#cbd5e1] dark:border-[#27272a] bg-[#f8fafc] dark:bg-[#09090b] px-1 text-center tabular-nums text-xs font-bold text-[#0f172a] dark:text-white focus:border-[#2563eb] focus:outline-none"
															/>
															<span className="text-[11px] font-bold text-[#94a3b8]">
																−
															</span>
															<input
																type="text"
																inputMode="numeric"
																title="현재 보유 재고량"
																aria-label={`${item.name} 재고량`}
																placeholder="재고"
																value={stockQty || ""}
																onChange={(e) => {
																	const cleaned = e.target.value.replace(
																		/[^0-9]/g,
																		"",
																	);
																	const nextStock = cleaned
																		? Number.parseInt(cleaned, 10)
																		: 0;
																	const nextContract = Math.max(
																		0,
																		expectedQty - nextStock,
																	);
																	onUpdateEntry(item.id, {
																		expectedQty,
																		stockQty: nextStock,
																		qty: nextContract,
																	});
																}}
																className="h-7 w-11 rounded-md border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] px-1 text-center tabular-nums text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa] placeholder:text-[#94a3b8] dark:placeholder:text-[#52525b] focus:border-[#f59e0b] focus:outline-none"
															/>
														</div>
														<span className="tabular-nums text-[10px] font-bold text-[#2563eb] dark:text-[#60a5fa]">
															계약 {contractQty} {item.unit}
														</span>
													</div>
												);
											})()}
										</td>

										{/* 1차(5월) · 2차(8월) · 3차(11월) 기성량 */}
										<td className="px-2 py-2 align-middle">
											<div className="flex flex-col items-center gap-1">
												<div className="flex items-center gap-1">
													{(
														[
															["q1Qty", "1차"],
															["q2Qty", "2차"],
															["q3Qty", "3차"],
														] as const
													).map(([field, label]) => (
														<input
															key={field}
															type="text"
															inputMode="numeric"
															aria-label={`${item.name} ${label} 기성량`}
															placeholder={label}
															value={entry[field] ? String(entry[field]) : ""}
															onChange={(e) => {
																const cleaned = e.target.value.replace(
																	/[^0-9]/g,
																	"",
																);
																onUpdateEntry(item.id, {
																	[field]: cleaned
																		? Number.parseInt(cleaned, 10)
																		: 0,
																});
															}}
															className="h-7 w-11 rounded-md border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] px-1 text-center tabular-nums text-[11px] font-semibold text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] dark:placeholder:text-[#52525b] focus:border-[#2563eb] focus:outline-none"
														/>
													))}
												</div>
												<span className="tabular-nums text-[10px] text-[#64748b] dark:text-[#a1a1aa]">
													누계 {progressQty} / 잔여{" "}
													{Math.max(0, entry.qty - progressQty)}
												</span>
											</div>
										</td>

										{/* 지출금액 / 계약예상액 */}
										<td className="px-2.5 py-2 align-middle text-right whitespace-nowrap">
											<div className="tabular-nums text-xs font-extrabold text-[#059669] dark:text-[#34d399]">
												{spentTotal > 0 ? formatWon(spentTotal) : "0원"}
											</div>
											<div className="tabular-nums text-[10px] text-[#64748b] dark:text-[#a1a1aa]">
												{!isSelected ? (
													"미포함"
												) : lineTotal !== null ? (
													<span>계약 {formatWon(lineTotal)}</span>
												) : (
													<span className="inline-flex items-center gap-0.5 text-[#f43f5e] dark:text-[#f87171] font-semibold">
														<AlertCircle size={10} />
														견적필요
													</span>
												)}
											</div>
										</td>

										{/* 산출근거 (산출내역서 반영) */}
										<td className="px-2 py-2 align-middle">
											<input
												type="text"
												value={entry.basis ?? ""}
												onChange={(e) =>
													onUpdateEntry(item.id, { basis: e.target.value })
												}
												placeholder="예: 8개소 × 2ea"
												aria-label={`${item.name} 산출근거`}
												className="h-7 w-full rounded-md border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] px-2 text-[11px] text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] dark:placeholder:text-[#52525b] focus:border-[#2563eb] focus:outline-none"
											/>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			)}
		</section>
	);
}
