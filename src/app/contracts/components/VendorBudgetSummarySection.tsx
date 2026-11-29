"use client";

import { ArrowRight, BarChart3 } from "lucide-react";
import { useEffect, useState } from "react";
import {
	MANUFACTURER_CONTRACT_LIST,
	type ManufacturerCategory,
} from "../contractRules";
import {
	type ConsumableItem,
	type HandoverPlanState,
	parseBaseQty,
	resolveBudgetAccount,
	resolveUnitPrice,
} from "../types";

export type VendorExecStatus = "미정" | "계획" | "계약진행" | "지출중" | "완료";
export type BundleSlot = "none" | "b1" | "b2" | "b3";

export interface VendorBudgetEntry {
	status: VendorExecStatus;
	maintContract: number;
	maintNonContract: number;
	matContract: number;
	matNonContract: number;
	spentAmount: number;
	/** true면 단가표 단가가 이미 VAT 포함(×1.0), false(기본)면 VAT 별도(×1.1) */
	vatIncluded?: boolean;
	contractDate?: string;
	expiryDate?: string;
	bundle?: BundleSlot;
}

interface VendorBudgetSummarySectionProps {
	items: ConsumableItem[];
	plan: HandoverPlanState;
	onJumpToManufacturer: (mfg: string, onlyUnpriced?: boolean) => void;
}

const STORAGE_KEY = "wms_vendor_budget_summary_v1";

/** 제조사 카드 ID → 단가표 마스터 manufacturer 명칭 매핑 */
const MASTER_MFG_MAP: Record<string, string> = {
	"mfg-hsk": "HSKorea",
	"mfg-ysi": "YSI",
	"mfg-shimadzu": "시마즈",
	"mfg-baeknyeon": "백년기술",
	"mfg-kisul": "기술과환경",
	"mfg-saerom": "새론이엔아이",
	"mfg-knr": "KNR",
	"mfg-easychem": "EasyChem",
	"mfg-tieng": "티아이시스템",
	"mfg-spex": "스펙스",
	"mfg-jmenv": "제이엠이엔비",
	"mfg-blprocess": "BL프로세스",
	"mfg-itox": "iTOX",
	"mfg-wilo": "윌로펌프",
};

const DEFAULT_ENTRY: VendorBudgetEntry = {
	status: "미정",
	maintContract: 0,
	maintNonContract: 0,
	matContract: 0,
	matNonContract: 0,
	spentAmount: 0,
};

const STATUS_BADGE: Record<VendorExecStatus, string> = {
	미정: "bg-[#f1f5f9] dark:bg-[#16161c] text-[#64748b] dark:text-[#a1a1aa] border-[#e2e8f0] dark:border-[#222228]",
	계획: "bg-[#2563eb]/15 text-[#2563eb] dark:text-[#60a5fa] border-[#2563eb]/30",
	계약진행:
		"bg-[#f59e0b]/15 text-[#f59e0b] dark:text-[#fbbf24] border-[#f59e0b]/30",
	지출중:
		"bg-[#38bdf8]/15 text-[#0284c7] dark:text-[#38bdf8] border-[#38bdf8]/30",
	완료: "bg-[#10b981]/15 text-[#059669] dark:text-[#34d399] border-[#10b981]/30",
};

function formatWonNum(val: number): string {
	if (!val) return "0원";
	return `${val.toLocaleString("ko-KR")}원`;
}

function parseNumInput(raw: string): number {
	const cleaned = raw.replace(/[^0-9]/g, "");
	return cleaned ? Number.parseInt(cleaned, 10) : 0;
}

function formatShortDateInput(raw: string): string {
	const digits = raw.replace(/[^0-9]/g, "");
	const norm =
		digits.length === 8 && digits.startsWith("20") ? digits.slice(2) : digits;
	const clipped = norm.slice(0, 6);
	if (clipped.length <= 2) return clipped;
	if (clipped.length <= 4) return `${clipped.slice(0, 2)}.${clipped.slice(2)}`;
	return `${clipped.slice(0, 2)}.${clipped.slice(2, 4)}.${clipped.slice(4)}`;
}

function DateInlineInput({
	value,
	onChange,
	ariaLabel,
}: {
	value: string;
	onChange: (val: string) => void;
	ariaLabel: string;
}) {
	return (
		<input
			type="text"
			inputMode="numeric"
			aria-label={ariaLabel}
			value={value}
			onChange={(ev) => onChange(formatShortDateInput(ev.target.value))}
			placeholder="-"
			title="숫자 6자리 입력 (예: 260401 → 26.04.01)"
			className="h-5 w-[68px] rounded border border-transparent hover:border-[#cbd5e1] dark:hover:border-[#3f3f46] focus:border-[#2563eb] bg-transparent focus:bg-white dark:focus:bg-[#111115] pl-1 pr-0 focus:pr-1 text-right tabular-nums text-[11px] font-semibold text-[#0f172a] dark:text-white placeholder:font-normal placeholder:text-[#cbd5e1] dark:placeholder:text-[#3f3f46] focus:outline-none transition-all"
		/>
	);
}

function MoneyInput({
	value,
	onChange,
	ariaLabel,
	textClassName,
}: {
	value: number;
	onChange: (val: number) => void;
	ariaLabel: string;
	textClassName: string;
}) {
	return (
		<div className="flex h-5 w-full items-center justify-end rounded border border-transparent hover:border-[#cbd5e1] dark:hover:border-[#3f3f46] focus-within:border-[#2563eb] bg-transparent focus-within:bg-white dark:focus-within:bg-[#111115] pl-1.5 pr-0 focus-within:pr-1 transition-all">
			<input
				type="text"
				inputMode="numeric"
				aria-label={ariaLabel}
				value={value ? value.toLocaleString("ko-KR") : ""}
				onChange={(ev) => onChange(parseNumInput(ev.target.value))}
				placeholder="-"
				className={`w-full bg-transparent text-right tabular-nums placeholder:text-[#cbd5e1] dark:placeholder:text-[#3f3f46] focus:outline-none ${textClassName}`}
			/>
			{value > 0 && (
				<span className={`shrink-0 tabular-nums ${textClassName}`}>원</span>
			)}
		</div>
	);
}

export default function VendorBudgetSummarySection({
	items,
	plan,
	onJumpToManufacturer,
}: VendorBudgetSummarySectionProps) {
	const [entries, setEntries] = useState<Record<string, VendorBudgetEntry>>({});
	const [catFilter, setCatFilter] = useState<
		"전체" | ManufacturerCategory | "독점"
	>("전체");
	const [query, setQuery] = useState("");
	const [hydrated, setHydrated] = useState(false);

	useEffect(() => {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				setEntries(JSON.parse(raw) as Record<string, VendorBudgetEntry>);
			}
		} catch {
			// ignore storage errors
		} finally {
			setHydrated(true);
		}
	}, []);

	useEffect(() => {
		if (!hydrated) return;
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
		} catch {
			// ignore storage errors
		}
	}, [entries, hydrated]);

	const getEntry = (id: string): VendorBudgetEntry =>
		entries[id] ?? DEFAULT_ENTRY;

	const updateEntry = (id: string, patch: Partial<VendorBudgetEntry>) => {
		setEntries((prev) => ({
			...prev,
			[id]: { ...(prev[id] ?? DEFAULT_ENTRY), ...patch },
		}));
	};

	// 단가표(구매·예산 산출) 연동 집계 (시설장비유지비 / 재료비 품목별 분리)
	const getMasterStats = (rowId: string, vatIncluded = false) => {
		const masterMfg = MASTER_MFG_MAP[rowId];
		if (!masterMfg) return null;
		const vatFactor = vatIncluded ? 1 : 1.1;
		const mfgItems = items.filter((i) => i.manufacturer === masterMfg);
		let selectedCount = 0;
		let selectedMaintRaw = 0;
		let selectedMatRaw = 0;
		let masterMaintRaw = 0;
		let masterMatRaw = 0;
		let progressSpentRaw = 0;
		let progressQtyTotal = 0;

		for (const item of mfgItems) {
			const entry = plan.entries[item.id];
			const { price } = resolveUnitPrice(item, entry);
			const resolvedBidPrice =
				entry?.bidPrice !== undefined
					? entry.bidPrice
					: (item.bidPrice ?? null);
			const effectivePrice =
				resolvedBidPrice !== null ? resolvedBidPrice : price;
			const acct = resolveBudgetAccount(item, entry);

			if (effectivePrice !== null) {
				const baseLine = effectivePrice * parseBaseQty(item.baseQty);
				if (acct === "material") {
					masterMatRaw += baseLine;
				} else {
					masterMaintRaw += baseLine;
				}
			}
			const qSum =
				(entry?.q1Qty ?? 0) + (entry?.q2Qty ?? 0) + (entry?.q3Qty ?? 0);
			if (qSum > 0) {
				progressQtyTotal += qSum;
				if (effectivePrice !== null) {
					progressSpentRaw += effectivePrice * qSum;
				}
			}
			if (!entry?.selected) continue;
			selectedCount++;
			if (effectivePrice !== null) {
				const selLine =
					effectivePrice * (entry.qty ?? parseBaseQty(item.baseQty));
				if (acct === "material") {
					selectedMatRaw += selLine;
				} else {
					selectedMaintRaw += selLine;
				}
			}
		}

		const useSelected = selectedCount > 0;
		const maintContractVatIncl = Math.round(
			(useSelected ? selectedMaintRaw : masterMaintRaw) * vatFactor,
		);
		const matContractVatIncl = Math.round(
			(useSelected ? selectedMatRaw : masterMatRaw) * vatFactor,
		);

		return {
			masterMfg,
			masterCount: mfgItems.length,
			selectedCount,
			selectedSumVatIncl: Math.round(
				(selectedMaintRaw + selectedMatRaw) * vatFactor,
			),
			masterSumVatIncl: Math.round((masterMaintRaw + masterMatRaw) * vatFactor),
			maintContractVatIncl,
			matContractVatIncl,
			progressSpentVatIncl: Math.round(progressSpentRaw * vatFactor),
			progressQtyTotal,
		};
	};

	const filteredRows = MANUFACTURER_CONTRACT_LIST.filter((r) => {
		if (catFilter === "독점" && !r.isExclusive) return false;
		if (
			catFilter !== "전체" &&
			catFilter !== "독점" &&
			r.category !== catFilter
		)
			return false;
		const q = query.trim().toLowerCase();
		if (!q) return true;
		return (
			r.name.toLowerCase().includes(q) ||
			r.equipment.toLowerCase().includes(q) ||
			r.maintenanceItems.toLowerCase().includes(q) ||
			r.materialItems.toLowerCase().includes(q) ||
			r.note.toLowerCase().includes(q)
		);
	});

	// 필터 기준 합계 집계 (집행률은 계약 금액 대비 계약 지출액만 산정, 비계약 제외)
	let totalMaintContract = 0;
	let totalMaintNonContract = 0;
	let totalMatContract = 0;
	let totalMatNonContract = 0;
	let totalContractSpent = 0;

	for (const row of filteredRows) {
		const e = getEntry(row.id);
		const master = getMasterStats(row.id, Boolean(e.vatIncluded));
		const maintContractVal = master
			? master.maintContractVatIncl
			: e.maintContract;
		const matContractVal = master ? master.matContractVatIncl : e.matContract;
		const contractSpentVal = master
			? master.progressSpentVatIncl
			: e.spentAmount;

		totalMaintContract += maintContractVal;
		totalMaintNonContract += e.maintNonContract;
		totalMatContract += matContractVal;
		totalMatNonContract += e.matNonContract;
		totalContractSpent += contractSpentVal;
	}

	const totalContract = totalMaintContract + totalMatContract;
	const totalNonContract = totalMaintNonContract + totalMatNonContract;
	const totalSpentAll = totalContractSpent + totalNonContract;
	const execRate =
		totalContract > 0
			? Math.round((totalContractSpent / totalContract) * 100)
			: 0;
	const maintRatio =
		totalContract > 0
			? Math.round((totalMaintContract / totalContract) * 100)
			: 0;
	const matRatio = totalContract > 0 ? 100 - maintRatio : 0;

	// 전체 지출 대비 비중 (기성 / 비계약)
	const spentContractShare =
		totalSpentAll > 0
			? Math.round((totalContractSpent / totalSpentAll) * 100)
			: 0;
	const spentNonContractShare =
		totalSpentAll > 0 ? 100 - spentContractShare : 0;

	// 전체 예산(4개 요소) 대비 도넛 차트 계산
	const grandTotal = totalContract + totalNonContract;

	// 계약 묶음 3개 집계 (전체 제조사 대상)
	const bundleTotals: Record<
		Exclude<BundleSlot, "none">,
		{ vendors: string[]; total: number }
	> = {
		b1: { vendors: [], total: 0 },
		b2: { vendors: [], total: 0 },
		b3: { vendors: [], total: 0 },
	};
	for (const row of MANUFACTURER_CONTRACT_LIST) {
		const e = getEntry(row.id);
		const slot = e.bundle ?? "none";
		if (slot === "none") continue;
		const master = getMasterStats(row.id, Boolean(e.vatIncluded));
		const rowTotal = master
			? master.maintContractVatIncl + master.matContractVatIncl
			: e.maintContract + e.matContract;
		bundleTotals[slot].vendors.push(row.name);
		bundleTotals[slot].total += rowTotal;
	}
	const contractShareOfGrand =
		grandTotal > 0 ? Math.round((totalContract / grandTotal) * 100) : 0;
	const pctMaintC =
		grandTotal > 0 ? Math.round((totalMaintContract / grandTotal) * 100) : 0;
	const pctMaintN =
		grandTotal > 0 ? Math.round((totalMaintNonContract / grandTotal) * 100) : 0;
	const pctMatC =
		grandTotal > 0 ? Math.round((totalMatContract / grandTotal) * 100) : 0;
	const pctMatN =
		grandTotal > 0 ? Math.round((totalMatNonContract / grandTotal) * 100) : 0;

	const donutR = 34;
	const donutC = 2 * Math.PI * donutR;
	const lenMaintC =
		grandTotal > 0 ? (totalMaintContract / grandTotal) * donutC : 0;
	const lenMaintN =
		grandTotal > 0 ? (totalMaintNonContract / grandTotal) * donutC : 0;
	const lenMatC = grandTotal > 0 ? (totalMatContract / grandTotal) * donutC : 0;
	const lenMatN =
		grandTotal > 0 ? (totalMatNonContract / grandTotal) * donutC : 0;

	return (
		<section className="rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] p-5 shadow-sm space-y-4">
			{/* 헤더 */}
			<div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e2e8f0] dark:border-[#222228] pb-3.5">
				<div className="flex items-center gap-2.5">
					<span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563eb]/15 text-[#2563eb] dark:text-[#60a5fa] shrink-0">
						<BarChart3 size={15} />
					</span>
					<h2 className="text-base font-extrabold tracking-tight text-[#0f172a] dark:text-white">
						제조사(대리점)별 계약 기준 · 예산·집행 통합 현황
					</h2>
					<span className="rounded-md bg-[#f1f5f9] dark:bg-[#16161c] px-2 py-0.5 tabular-nums text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
						{filteredRows.length}개 항목
					</span>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<input
						type="text"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder="업체·장비·품목 검색"
						className="h-8 w-40 rounded-lg border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] px-2.5 text-xs text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] dark:placeholder:text-[#71717a] focus:border-[#2563eb] focus:outline-none"
					/>
					<div className="flex items-center gap-1 rounded-lg bg-[#f1f5f9] dark:bg-[#09090b] p-1 border border-[#e2e8f0] dark:border-[#222228]">
						{(
							["전체", "국가망", "소규모", "부대장비·기타", "독점"] as const
						).map((cat) => {
							const active = catFilter === cat;
							return (
								<button
									key={cat}
									type="button"
									onClick={() => setCatFilter(cat)}
									className={`rounded-md px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
										active
											? "bg-white dark:bg-[#16161c] text-[#2563eb] dark:text-[#60a5fa] shadow-xs"
											: "text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white"
									}`}
								>
									{cat}
								</button>
							);
						})}
					</div>
				</div>
			</div>

			{/* 상단 시각적 요약 3분할 대칭 차트 카드 (2 : 1 : 2 비율) */}
			<div className="grid grid-cols-1 lg:grid-cols-5 gap-2.5">
				{/* 좌측 2칸: 계약 금액 합계 */}
				<div className="lg:col-span-2 rounded-xl border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] p-3 flex flex-col justify-between gap-2">
					<div className="flex items-baseline justify-between gap-2">
						<div>
							<div className="text-[11px] font-bold text-[#2563eb] dark:text-[#60a5fa]">
								계약 금액 합계
							</div>
							<div className="tabular-nums text-base font-extrabold tracking-tight text-[#0f172a] dark:text-white">
								{formatWonNum(totalContract)}
							</div>
						</div>
						<div className="text-right">
							<div className="text-[10px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
								전체 예산 (계약 외 포함)
							</div>
							<div className="tabular-nums text-xs font-bold text-[#64748b] dark:text-[#a1a1aa]">
								{formatWonNum(grandTotal)}
							</div>
						</div>
					</div>

					<div className="space-y-1.5">
						<div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#e2e8f0] dark:bg-[#222228]">
							{totalContract > 0 && (
								<>
									<div
										className="h-full bg-[#2563eb] transition-all"
										style={{ width: `${maintRatio}%` }}
									/>
									<div
										className="h-full bg-[#10b981] transition-all"
										style={{ width: `${matRatio}%` }}
									/>
								</>
							)}
						</div>
						<div className="flex items-center justify-between gap-2 text-[10px] tabular-nums">
							<span className="flex items-center gap-1 text-[#334155] dark:text-[#d4d4d8]">
								<span className="h-2 w-2 rounded-sm bg-[#2563eb] shrink-0" />
								유지비{" "}
								<strong className="text-[#0f172a] dark:text-white">
									{formatWonNum(totalMaintContract)}
								</strong>
								<span className="text-[#64748b] dark:text-[#a1a1aa]">
									{maintRatio}%
								</span>
							</span>
							<span className="flex items-center gap-1 text-[#334155] dark:text-[#d4d4d8]">
								<span className="h-2 w-2 rounded-sm bg-[#10b981] shrink-0" />
								재료비{" "}
								<strong className="text-[#059669] dark:text-[#34d399]">
									{formatWonNum(totalMatContract)}
								</strong>
								<span className="text-[#64748b] dark:text-[#a1a1aa]">
									{matRatio}%
								</span>
							</span>
						</div>
					</div>
				</div>

				{/* 중앙 1칸: 4개 요소 원형 도넛 차트 + 컴팩트 범례 */}
				<div className="lg:col-span-1 rounded-xl border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] p-3 flex items-center justify-center gap-3.5">
					<div className="relative h-[82px] w-[82px] shrink-0">
						<svg
							viewBox="0 0 88 88"
							className="h-full w-full -rotate-90"
							role="img"
							aria-label="예산 구성 4요소 원형 차트"
						>
							<circle
								cx="44"
								cy="44"
								r={donutR}
								fill="none"
								strokeWidth="9"
								className="stroke-[#e2e8f0] dark:stroke-[#222228]"
							/>
							{grandTotal > 0 && (
								<>
									<circle
										cx="44"
										cy="44"
										r={donutR}
										fill="none"
										stroke="#2563eb"
										strokeWidth="9"
										strokeDasharray={`${lenMaintC} ${donutC}`}
										strokeDashoffset={0}
									/>
									<circle
										cx="44"
										cy="44"
										r={donutR}
										fill="none"
										stroke="#f59e0b"
										strokeWidth="9"
										strokeDasharray={`${lenMaintN} ${donutC}`}
										strokeDashoffset={-lenMaintC}
									/>
									<circle
										cx="44"
										cy="44"
										r={donutR}
										fill="none"
										stroke="#10b981"
										strokeWidth="9"
										strokeDasharray={`${lenMatC} ${donutC}`}
										strokeDashoffset={-(lenMaintC + lenMaintN)}
									/>
									<circle
										cx="44"
										cy="44"
										r={donutR}
										fill="none"
										stroke="#38bdf8"
										strokeWidth="9"
										strokeDasharray={`${lenMatN} ${donutC}`}
										strokeDashoffset={-(lenMaintC + lenMaintN + lenMatC)}
									/>
								</>
							)}
						</svg>
						<div className="absolute inset-0 flex flex-col items-center justify-center text-center">
							<span className="text-[9px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
								계약 비중
							</span>
							<span className="tabular-nums text-sm font-extrabold text-[#0f172a] dark:text-white">
								{contractShareOfGrand}%
							</span>
						</div>
					</div>

					<div className="space-y-1 text-[11px] tabular-nums">
						<div className="flex items-center justify-between gap-3">
							<span className="flex items-center gap-1.5 text-[#64748b] dark:text-[#a1a1aa]">
								<span className="h-2 w-2 rounded-full bg-[#2563eb] shrink-0" />
								유지비(계약)
							</span>
							<span className="font-bold text-[#0f172a] dark:text-white">
								{pctMaintC}%
							</span>
						</div>
						<div className="flex items-center justify-between gap-3">
							<span className="flex items-center gap-1.5 text-[#64748b] dark:text-[#a1a1aa]">
								<span className="h-2 w-2 rounded-full bg-[#f59e0b] shrink-0" />
								유지비(계약외)
							</span>
							<span className="font-bold text-[#0f172a] dark:text-white">
								{pctMaintN}%
							</span>
						</div>
						<div className="flex items-center justify-between gap-3">
							<span className="flex items-center gap-1.5 text-[#64748b] dark:text-[#a1a1aa]">
								<span className="h-2 w-2 rounded-full bg-[#10b981] shrink-0" />
								재료비(계약)
							</span>
							<span className="font-bold text-[#0f172a] dark:text-white">
								{pctMatC}%
							</span>
						</div>
						<div className="flex items-center justify-between gap-3">
							<span className="flex items-center gap-1.5 text-[#64748b] dark:text-[#a1a1aa]">
								<span className="h-2 w-2 rounded-full bg-[#38bdf8] shrink-0" />
								재료비(계약외)
							</span>
							<span className="font-bold text-[#0f172a] dark:text-white">
								{pctMatN}%
							</span>
						</div>
					</div>
				</div>

				{/* 우측 2칸: 총 지출 현황 (기성 + 계약 외 지출) */}
				<div className="lg:col-span-2 rounded-xl border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] p-3 flex flex-col justify-between gap-2">
					<div className="flex items-baseline justify-between gap-2">
						<div>
							<div className="text-[11px] font-bold text-[#0284c7] dark:text-[#38bdf8]">
								총 지출액 (기성 + 계약 외 지출)
							</div>
							<div className="tabular-nums text-base font-extrabold tracking-tight text-[#0f172a] dark:text-white">
								{formatWonNum(totalSpentAll)}
							</div>
						</div>
						<div className="text-right">
							<div className="text-[10px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
								계약 집행률
							</div>
							<div
								className={`tabular-nums text-sm font-extrabold ${
									execRate > 100
										? "text-[#f43f5e] dark:text-[#f87171]"
										: "text-[#0284c7] dark:text-[#38bdf8]"
								}`}
							>
								{execRate}%{execRate > 100 ? " 초과" : ""}
							</div>
						</div>
					</div>

					<div className="space-y-1.5">
						<div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#e2e8f0] dark:bg-[#222228]">
							{totalSpentAll > 0 && (
								<>
									<div
										className={`h-full transition-all ${
											execRate > 100 ? "bg-[#f43f5e]" : "bg-[#38bdf8]"
										}`}
										style={{ width: `${spentContractShare}%` }}
									/>
									<div
										className="h-full bg-[#f59e0b] transition-all"
										style={{ width: `${spentNonContractShare}%` }}
									/>
								</>
							)}
						</div>
						<div className="flex items-center justify-between gap-2 text-[10px] tabular-nums">
							<span className="flex items-center gap-1 text-[#334155] dark:text-[#d4d4d8]">
								<span
									className={`h-2 w-2 rounded-sm shrink-0 ${
										execRate > 100 ? "bg-[#f43f5e]" : "bg-[#38bdf8]"
									}`}
								/>
								기성{" "}
								<strong className="text-[#0f172a] dark:text-white">
									{formatWonNum(totalContractSpent)}
								</strong>
								<span className="text-[#64748b] dark:text-[#a1a1aa]">
									{spentContractShare}%
								</span>
							</span>
							<span className="flex items-center gap-1 text-[#334155] dark:text-[#d4d4d8]">
								<span className="h-2 w-2 rounded-sm bg-[#f59e0b] shrink-0" />
								계약 외 지출{" "}
								<strong className="text-[#f59e0b] dark:text-[#fbbf24]">
									{formatWonNum(totalNonContract)}
								</strong>
								<span className="text-[#64748b] dark:text-[#a1a1aa]">
									{spentNonContractShare}%
								</span>
							</span>
						</div>
					</div>
				</div>
			</div>

			{/* 계약 묶음 3개 요약 카드 (상단 3분할 현황과 3열 정렬) */}
			<div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
				{(
					[
						{ id: "b1", label: "계약 묶음 1" },
						{ id: "b2", label: "계약 묶음 2" },
						{ id: "b3", label: "계약 묶음 3" },
					] as const
				).map((b) => {
					const info = bundleTotals[b.id];
					return (
						<div
							key={b.id}
							className="rounded-xl border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] px-3.5 py-2.5 flex items-center justify-between gap-3"
						>
							<div className="min-w-0">
								<div className="flex items-center gap-1.5">
									<span className="text-[11px] font-bold text-[#2563eb] dark:text-[#60a5fa] whitespace-nowrap">
										{b.label}
									</span>
									<span className="text-[10px] font-semibold text-[#64748b] dark:text-[#a1a1aa] tabular-nums">
										({info.vendors.length}개사)
									</span>
								</div>
								<div
									className="mt-0.5 truncate text-[11px] text-[#475569] dark:text-[#a1a1aa]"
									title={
										info.vendors.length > 0
											? info.vendors.join(", ")
											: "아래 표에서 제조사를 선택하세요"
									}
								>
									{info.vendors.length > 0
										? info.vendors.join(" · ")
										: "미지정 (아래 표에서 선택)"}
								</div>
							</div>
							<div className="shrink-0 text-right tabular-nums">
								<div className="text-[10px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
									합산 계약액
								</div>
								<div className="text-sm font-extrabold text-[#0f172a] dark:text-white">
									{formatWonNum(info.total)}
								</div>
							</div>
						</div>
					);
				})}
			</div>

			{/* 본문: 종합 표 + 행 클릭 시 상세 카드 펼침 */}
			{filteredRows.length === 0 ? (
				<div className="rounded-xl border border-dashed border-[#cbd5e1] dark:border-[#222228] py-8 text-center text-xs text-[#64748b] dark:text-[#a1a1aa]">
					검색 조건에 일치하는 업체가 없습니다.
				</div>
			) : (
				<div className="overflow-x-auto rounded-xl border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b]">
					<table className="w-full border-collapse text-xs">
						<thead>
							<tr className="border-b border-[#e2e8f0] dark:border-[#222228] bg-[#f1f5f9] dark:bg-[#16161c] text-[11px] font-bold text-[#64748b] dark:text-[#a1a1aa]">
								<th className="w-[215px] px-3.5 py-2.5 text-left whitespace-nowrap">
									업체 · 장비
								</th>
								<th className="w-[136px] px-3 py-2.5 text-center whitespace-nowrap border-l border-[#e2e8f0]/70 dark:border-[#222228]">
									상태 · 계약일
								</th>
								<th className="w-[178px] px-3.5 py-2.5 text-center whitespace-nowrap border-l border-[#e2e8f0]/70 dark:border-[#222228]">
									계약금액
								</th>
								<th className="w-[172px] px-3.5 py-2.5 text-center whitespace-nowrap text-[#f59e0b] dark:text-[#fbbf24] border-l border-[#e2e8f0]/70 dark:border-[#222228]">
									계약 외 지출
								</th>
								<th className="w-[176px] px-3.5 py-2.5 text-center whitespace-nowrap text-[#0284c7] dark:text-[#38bdf8] border-l border-[#e2e8f0]/70 dark:border-[#222228]">
									지출 · 집행률
								</th>
								<th className="px-3.5 py-2.5 text-left whitespace-nowrap border-l border-[#e2e8f0]/70 dark:border-[#222228]">
									품목 · 비고
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-[#e2e8f0] dark:divide-[#222228]">
							{filteredRows.map((row) => {
								const e = getEntry(row.id);
								const master = getMasterStats(row.id, Boolean(e.vatIncluded));
								const maintContractVal = master
									? master.maintContractVatIncl
									: e.maintContract;
								const matContractVal = master
									? master.matContractVatIncl
									: e.matContract;
								const rowContractTotal = maintContractVal + matContractVal;
								const rowContractSpent = master
									? master.progressSpentVatIncl
									: e.spentAmount;
								const rowNonContract = e.maintNonContract + e.matNonContract;
								const rowRate =
									rowContractTotal > 0
										? Math.round((rowContractSpent / rowContractTotal) * 100)
										: 0;
								const isOverBudget = rowRate > 100;

								return (
									<tr
										key={row.id}
										className="transition-colors hover:bg-[#2563eb]/5 dark:hover:bg-[#2563eb]/10"
									>
										<td className="px-3.5 py-2.5 align-middle whitespace-nowrap">
											<div className="flex flex-col gap-0.5">
												<div className="flex h-5 items-center gap-1.5">
													<span className="text-[13px] font-bold text-[#0f172a] dark:text-white">
														{row.name}
													</span>
													<span className="rounded bg-[#f1f5f9] dark:bg-[#16161c] px-1.5 py-0.5 text-[10px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
														{row.category}
													</span>
													{row.isExclusive && (
														<span className="rounded px-1 py-0.5 text-[10px] font-bold bg-[#f59e0b]/15 text-[#f59e0b] dark:text-[#fbbf24]">
															독점
														</span>
													)}
													{master && (
														<button
															type="button"
															onClick={() =>
																onJumpToManufacturer(master.masterMfg, false)
															}
															title="클릭하여 단가표로 이동"
															className="inline-flex items-center gap-0.5 rounded bg-[#2563eb]/15 hover:bg-[#2563eb]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#2563eb] dark:text-[#60a5fa] transition-colors"
														>
															<span>단가표</span>
															<ArrowRight size={10} />
														</button>
													)}
												</div>
												<div
													className="flex h-5 items-center text-[11px] text-[#64748b] dark:text-[#a1a1aa] truncate max-w-[205px]"
													title={row.equipment}
												>
													{row.equipment}
												</div>
												<div className="mt-1 border-t border-dashed border-[#e2e8f0] dark:border-[#27272f] pt-1">
													<div className="flex h-5 items-center justify-between gap-2 tabular-nums text-[10px] text-[#94a3b8] dark:text-[#71717a]">
														<span>
															{master
																? master.selectedCount > 0
																	? `계약 품목 ${master.selectedCount} / ${master.masterCount}종`
																	: `등록 품목 ${master.masterCount}종`
																: "수기 관리"}
														</span>
														<select
															aria-label={`${row.name} 계약 묶음 선택`}
															value={e.bundle ?? "none"}
															onChange={(ev) =>
																updateEntry(row.id, {
																	bundle: ev.target.value as BundleSlot,
																})
															}
															className={`h-4 rounded border px-1 text-[10px] font-bold focus:outline-none ${
																e.bundle && e.bundle !== "none"
																	? "border-[#2563eb]/40 bg-[#2563eb]/15 text-[#2563eb] dark:text-[#60a5fa]"
																	: "border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] text-[#64748b] dark:text-[#a1a1aa]"
															}`}
														>
															<option value="none">묶음 없음</option>
															<option value="b1">묶음 1</option>
															<option value="b2">묶음 2</option>
															<option value="b3">묶음 3</option>
														</select>
													</div>
												</div>
											</div>
										</td>

										{/* 상태 · 계약일 (상태 / 계약일 / 점선 / 만료일) */}
										<td className="px-3 py-2.5 align-middle whitespace-nowrap border-l border-[#e2e8f0]/60 dark:border-[#222228]/60">
											<div className="flex w-full flex-col gap-0.5">
												<div className="flex h-5 items-center justify-between gap-1.5">
													<span className="text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
														상태
													</span>
													<select
														aria-label={`${row.name} 진행상태`}
														value={e.status}
														onChange={(ev) =>
															updateEntry(row.id, {
																status: ev.target.value as VendorExecStatus,
															})
														}
														className={`h-5 rounded border px-1 text-[10px] font-bold focus:outline-none ${STATUS_BADGE[e.status]}`}
													>
														{(
															[
																"미정",
																"계획",
																"계약진행",
																"지출중",
																"완료",
															] as const
														).map((st) => (
															<option
																key={st}
																value={st}
																className="bg-white dark:bg-[#111115] text-[#0f172a] dark:text-white"
															>
																{st}
															</option>
														))}
													</select>
												</div>
												<div className="flex h-5 items-center justify-between gap-1.5">
													<span className="text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
														계약일
													</span>
													<DateInlineInput
														value={e.contractDate ?? ""}
														onChange={(val) =>
															updateEntry(row.id, { contractDate: val })
														}
														ariaLabel={`${row.name} 계약일`}
													/>
												</div>
												<div className="mt-1 border-t border-dashed border-[#e2e8f0] dark:border-[#27272f] pt-1">
													<div className="flex h-5 items-center justify-between gap-1.5">
														<span className="text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
															만료일
														</span>
														<DateInlineInput
															value={e.expiryDate ?? ""}
															onChange={(val) =>
																updateEntry(row.id, { expiryDate: val })
															}
															ariaLabel={`${row.name} 만료일`}
														/>
													</div>
												</div>
											</div>
										</td>

										{/* 1열: 계약금액 (유지비 / 재료비 / 점선 / 계약합계) */}
										<td className="px-3.5 py-2.5 align-middle whitespace-nowrap border-l border-[#e2e8f0]/60 dark:border-[#222228]/60">
											<div className="flex w-full flex-col gap-0.5">
												<div className="flex h-5 items-center justify-between gap-2">
													<span className="text-[11px] font-semibold text-[#2563eb] dark:text-[#60a5fa]">
														유지비
													</span>
													{master ? (
														<button
															type="button"
															onClick={() =>
																onJumpToManufacturer(master.masterMfg, false)
															}
															title={`단가표 이동 (${master.selectedCount > 0 ? `선정 ${master.selectedCount}종` : `기준 ${master.masterCount}종`})`}
															className={`tabular-nums text-xs font-bold text-right transition-colors hover:underline ${
																maintContractVal > 0
																	? "text-[#2563eb] dark:text-[#60a5fa]"
																	: "text-[#cbd5e1] dark:text-[#3f3f46] font-normal"
															}`}
														>
															{maintContractVal > 0
																? formatWonNum(maintContractVal)
																: "-"}
														</button>
													) : (
														<div className="w-24">
															<MoneyInput
																value={e.maintContract}
																onChange={(val) =>
																	updateEntry(row.id, { maintContract: val })
																}
																ariaLabel={`${row.name} 시설장비유지비 계약금액`}
																textClassName="text-xs font-bold text-[#2563eb] dark:text-[#60a5fa]"
															/>
														</div>
													)}
												</div>
												<div className="flex h-5 items-center justify-between gap-2">
													<span className="text-[11px] font-semibold text-[#059669] dark:text-[#34d399]">
														재료비
													</span>
													{master ? (
														<button
															type="button"
															onClick={() =>
																onJumpToManufacturer(master.masterMfg, false)
															}
															title="클릭하여 단가표에서 재료비 품목 확인"
															className={`tabular-nums text-xs font-bold text-right transition-colors hover:underline ${
																matContractVal > 0
																	? "text-[#059669] dark:text-[#34d399]"
																	: "text-[#cbd5e1] dark:text-[#3f3f46] font-normal"
															}`}
														>
															{matContractVal > 0
																? formatWonNum(matContractVal)
																: "-"}
														</button>
													) : (
														<div className="w-24">
															<MoneyInput
																value={e.matContract}
																onChange={(val) =>
																	updateEntry(row.id, { matContract: val })
																}
																ariaLabel={`${row.name} 재료비 계약금액`}
																textClassName="text-xs font-bold text-[#059669] dark:text-[#34d399]"
															/>
														</div>
													)}
												</div>
												<div className="mt-1 border-t border-dashed border-[#e2e8f0] dark:border-[#27272f] pt-1">
													<div className="flex h-5 items-center justify-between gap-1.5 tabular-nums">
														<span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
															<span>합계</span>
															{master && (
																<button
																	type="button"
																	onClick={() => {
																		const nextIncluded = !e.vatIncluded;
																		const msg = nextIncluded
																			? `[${row.name}] 현재 부가세 제외 가격으로 표시되어 있습니다.\n부가세 포함 가격이십니까?`
																			: `[${row.name}] 현재 부가세 포함 가격으로 표시되어 있습니다.\n부가세 제외 가격이십니까?`;
																		if (window.confirm(msg)) {
																			updateEntry(row.id, {
																				vatIncluded: nextIncluded,
																			});
																		}
																	}}
																	title={
																		e.vatIncluded
																			? "단가표 부가세 포함 가격 활성 (클릭하여 변경)"
																			: "단가표 부가세 제외 가격 기준 (클릭하여 변경)"
																	}
																	className={`rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-tight transition-colors ${
																		e.vatIncluded
																			? "border-[#2563eb]/35 bg-[#2563eb]/15 text-[#2563eb] dark:text-[#60a5fa]"
																			: "border-transparent bg-[#f1f5f9] dark:bg-[#16161c] text-[#94a3b8] dark:text-[#71717a] line-through decoration-[1.5px] decoration-[#475569] dark:decoration-white/80 hover:text-[#64748b] dark:hover:text-[#a1a1aa]"
																	}`}
																>
																	VAT
																</button>
															)}
														</span>
														<strong
															className={`text-xs font-extrabold ${
																rowContractTotal > 0
																	? "text-[#0f172a] dark:text-white"
																	: "font-normal text-[#cbd5e1] dark:text-[#3f3f46]"
															}`}
														>
															{rowContractTotal > 0
																? formatWonNum(rowContractTotal)
																: "-"}
														</strong>
													</div>
												</div>
											</div>
										</td>

										{/* 2열: 계약 외 지출 (유지비 / 재료비 / 점선 / 합계) */}
										<td className="px-3.5 py-2.5 align-middle whitespace-nowrap border-l border-[#e2e8f0]/60 dark:border-[#222228]/60">
											<div className="flex w-full flex-col gap-0.5">
												<div className="flex h-5 items-center justify-between gap-2">
													<span className="text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
														유지비
													</span>
													<div className="w-24">
														<MoneyInput
															value={e.maintNonContract}
															onChange={(val) =>
																updateEntry(row.id, { maintNonContract: val })
															}
															ariaLabel={`${row.name} 시설장비유지비 계약 외 지출`}
															textClassName="text-xs font-bold text-[#f59e0b] dark:text-[#fbbf24]"
														/>
													</div>
												</div>
												<div className="flex h-5 items-center justify-between gap-2">
													<span className="text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
														재료비
													</span>
													<div className="w-24">
														<MoneyInput
															value={e.matNonContract}
															onChange={(val) =>
																updateEntry(row.id, { matNonContract: val })
															}
															ariaLabel={`${row.name} 재료비 계약 외 지출`}
															textClassName="text-xs font-bold text-[#f59e0b] dark:text-[#fbbf24]"
														/>
													</div>
												</div>
												<div className="mt-1 border-t border-dashed border-[#e2e8f0] dark:border-[#27272f] pt-1">
													<div className="flex h-5 items-center justify-between gap-2 tabular-nums">
														<span className="text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
															합계
														</span>
														<strong
															className={`text-xs font-extrabold ${
																rowNonContract > 0
																	? "text-[#f59e0b] dark:text-[#fbbf24]"
																	: "font-normal text-[#cbd5e1] dark:text-[#3f3f46]"
															}`}
														>
															{rowNonContract > 0
																? formatWonNum(rowNonContract)
																: "-"}
														</strong>
													</div>
												</div>
											</div>
										</td>

										{/* 3열: 지출 · 집행률 (기성 / 게이지 바 / 점선 / 총지출) */}
										<td className="px-3.5 py-2.5 align-middle whitespace-nowrap border-l border-[#e2e8f0]/60 dark:border-[#222228]/60">
											<div className="flex w-full flex-col gap-0.5">
												<div className="flex h-5 items-center justify-between gap-1.5 tabular-nums">
													<span
														className={`text-[11px] font-bold ${
															isOverBudget
																? "text-[#f43f5e] dark:text-[#f87171]"
																: "text-[#0284c7] dark:text-[#38bdf8]"
														}`}
													>
														기성 ({rowRate}%{isOverBudget ? " 초과" : ""})
													</span>
													{master ? (
														<span
															title="단가표 1~3차 기성량 합계"
															className={`text-xs font-bold ${
																isOverBudget
																	? "text-[#f43f5e] dark:text-[#f87171]"
																	: rowContractSpent > 0
																		? "text-[#0284c7] dark:text-[#38bdf8]"
																		: "font-normal text-[#cbd5e1] dark:text-[#3f3f46]"
															}`}
														>
															{rowContractSpent > 0
																? formatWonNum(rowContractSpent)
																: "-"}
														</span>
													) : (
														<div className="w-24">
															<MoneyInput
																value={e.spentAmount}
																onChange={(val) =>
																	updateEntry(row.id, { spentAmount: val })
																}
																ariaLabel={`${row.name} 계약 지출액`}
																textClassName="text-xs font-bold text-[#0284c7] dark:text-[#38bdf8]"
															/>
														</div>
													)}
												</div>
												<div className="flex h-5 items-center">
													<div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e2e8f0] dark:bg-[#222228]">
														<div
															className={`h-full rounded-full transition-all ${
																isOverBudget ? "bg-[#f43f5e]" : "bg-[#38bdf8]"
															}`}
															style={{ width: `${Math.min(100, rowRate)}%` }}
														/>
													</div>
												</div>
												<div className="mt-1 border-t border-dashed border-[#e2e8f0] dark:border-[#27272f] pt-1">
													<div className="flex h-5 items-center justify-between gap-2 tabular-nums">
														<span className="text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
															총지출
														</span>
														<strong
															className={`text-xs font-extrabold ${
																rowContractSpent + rowNonContract > 0
																	? isOverBudget
																		? "text-[#f43f5e] dark:text-[#f87171]"
																		: "text-[#0f172a] dark:text-white"
																	: "font-normal text-[#cbd5e1] dark:text-[#3f3f46]"
															}`}
														>
															{rowContractSpent + rowNonContract > 0
																? formatWonNum(
																		rowContractSpent + rowNonContract,
																	)
																: "-"}
														</strong>
													</div>
												</div>
											</div>
										</td>

										{/* 4열: 품목 · 비고 (유지비 품목 / 재료비 품목 / 점선 / 특이사항) */}
										<td className="px-3.5 py-2.5 align-middle max-w-[270px] border-l border-[#e2e8f0]/60 dark:border-[#222228]/60">
											<div className="flex w-full flex-col gap-0.5">
												<div
													className="flex h-5 items-center gap-1.5 text-[11px] min-w-0"
													title={`유지비 품목: ${row.maintenanceItems}`}
												>
													<span className="shrink-0 font-semibold text-[#64748b] dark:text-[#a1a1aa]">
														유지
													</span>
													<span className="truncate text-[#334155] dark:text-[#d4d4d8]">
														{row.maintenanceItems}
													</span>
												</div>
												<div
													className="flex h-5 items-center gap-1.5 text-[11px] min-w-0"
													title={
														row.materialItems === "-"
															? "재료비 해당 없음"
															: `재료비 품목: ${row.materialItems}`
													}
												>
													<span className="shrink-0 font-semibold text-[#64748b] dark:text-[#a1a1aa]">
														재료
													</span>
													{row.materialItems === "-" ? (
														<span className="text-[#cbd5e1] dark:text-[#3f3f46]">
															-
														</span>
													) : (
														<span className="truncate font-semibold text-[#059669] dark:text-[#34d399]">
															{row.materialItems}
														</span>
													)}
												</div>
												<div className="mt-1 border-t border-dashed border-[#e2e8f0] dark:border-[#27272f] pt-1">
													<div
														className="flex h-5 items-center text-[11px] text-[#64748b] dark:text-[#a1a1aa] min-w-0"
														title={row.note}
													>
														<span className="truncate">{row.note}</span>
													</div>
												</div>
											</div>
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
