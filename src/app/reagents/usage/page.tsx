"use client";

import {
	ArrowLeft,
	Beaker,
	BookOpen,
	Check,
	Copy,
	Download,
	FlaskConical,
	RotateCcw,
	Search,
	SlidersHorizontal,
	Table2,
	X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { parseStationArray, type Station } from "@/app/map/stationData";
import { NATIONAL_STATION_ORDER_NAMES } from "@/app/map/stations/stationOrder";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useStations } from "@/utils/supabase/hooks";
import {
	MANUAL_CATEGORIES,
	MANUAL_RECIPES,
	type ManualCategory,
	matchStationRecipes,
	RAW_REAGENT_MAP,
	RAW_REAGENTS,
} from "../data/reagentManual";

type ViewTab = "usage" | "recipes" | "raw";
type UsageMode = "raw" | "solution";
type PeriodMode = "monthly" | "yearly";

const STORAGE_KEY = "wms_reagent_custom_monthly_l_v1";
const GROUP_STORAGE_KEY = "wms_reagent_station_groups_v1";

const normalizeStr = (str: string) => str.replace(/[^가-힣a-zA-Z0-9]/g, "");

const getSortIndex = (stationName: string) => {
	const normalizedTarget = normalizeStr(stationName);
	let idx = NATIONAL_STATION_ORDER_NAMES.findIndex(
		(name) => normalizeStr(name) === normalizedTarget,
	);
	if (idx !== -1) return idx;

	const baseTarget = normalizedTarget.replace(/소규모|국가망/g, "");
	idx = NATIONAL_STATION_ORDER_NAMES.findIndex((name) => {
		const baseName = normalizeStr(name).replace(/소규모|국가망/g, "");
		return baseName.includes(baseTarget) || baseTarget.includes(baseName);
	});
	return idx !== -1 ? idx : 999;
};

const CATEGORY_BADGE_CLASS: Record<ManualCategory, string> = {
	TOC: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
	TP: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
	TN: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
	HM: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
	Phenol: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
	생물감시: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
	STD: "bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/20",
};

const formatQty = (val: number) => {
	if (val === 0) return "-";
	if (val >= 100) return Math.round(val).toLocaleString("ko-KR");
	if (val >= 10) return Number(val.toFixed(1)).toLocaleString("ko-KR");
	return Number(val.toFixed(2)).toLocaleString("ko-KR");
};

export default function ReagentUsageAndManualPage() {
	const { stations: allStations, isLoading: isLoadingStations } = useStations();

	const [activeTab, setActiveTab] = useState<ViewTab>("usage");
	const [usageMode, setUsageMode] = useState<UsageMode>("raw");
	const [periodMode, setPeriodMode] = useState<PeriodMode>("monthly");
	const [selectedCategory, setSelectedCategory] = useState<string>("전체");
	const [searchQuery, setSearchQuery] = useState("");
	const [copied, setCopied] = useState(false);

	// 사용자 커스텀 월간 소비량 (recipeId -> L/월)
	const [customMonthlyL, setCustomMonthlyL] = useState<Record<string, number>>(
		{},
	);
	const [isConfigOpen, setIsConfigOpen] = useState(false);

	// 2개 그룹 체크 상태 (stationKey -> boolean)
	const [group1Set, setGroup1Set] = useState<string[]>([]);
	const [group2Set, setGroup2Set] = useState<string[]>([]);

	useEffect(() => {
		try {
			const saved = localStorage.getItem(STORAGE_KEY);
			if (saved) {
				setCustomMonthlyL(JSON.parse(saved));
			}
			const savedGroups = localStorage.getItem(GROUP_STORAGE_KEY);
			if (savedGroups) {
				const parsed = JSON.parse(savedGroups);
				if (Array.isArray(parsed.g1)) setGroup1Set(parsed.g1);
				if (Array.isArray(parsed.g2)) setGroup2Set(parsed.g2);
			}
		} catch {
			// ignore
		}
	}, []);

	const toggleGroupStation = (group: 1 | 2, stationKey: string) => {
		const update = (prev: string[]) =>
			prev.includes(stationKey)
				? prev.filter((k) => k !== stationKey)
				: [...prev, stationKey];

		if (group === 1) {
			setGroup1Set((prev) => {
				const next = update(prev);
				try {
					localStorage.setItem(
						GROUP_STORAGE_KEY,
						JSON.stringify({ g1: next, g2: group2Set }),
					);
				} catch {
					// ignore
				}
				return next;
			});
		} else {
			setGroup2Set((prev) => {
				const next = update(prev);
				try {
					localStorage.setItem(
						GROUP_STORAGE_KEY,
						JSON.stringify({ g1: group1Set, g2: next }),
					);
				} catch {
					// ignore
				}
				return next;
			});
		}
	};

	const updateCustomMonthly = (recipeId: string, raw: string) => {
		setCustomMonthlyL((prev) => {
			const next = { ...prev };
			const trimmed = raw.trim();
			if (trimmed === "") {
				delete next[recipeId];
			} else {
				const num = Number(trimmed);
				if (!Number.isNaN(num) && num >= 0) {
					next[recipeId] = num;
				}
			}
			try {
				localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
			} catch {
				// ignore
			}
			return next;
		});
	};

	const resetCustomMonthly = () => {
		setCustomMonthlyL({});
		try {
			localStorage.removeItem(STORAGE_KEY);
		} catch {
			// ignore
		}
		toast.success("월간 소비량 설정을 매뉴얼 기본값으로 초기화했습니다.");
	};

	// 국가측정소 목록 (정렬 적용)
	const nationalStations = useMemo(() => {
		if (!allStations) return [];
		return [...(allStations as Station[])]
			.filter((s) => s.type === "station")
			.sort((a, b) => {
				const idxA = getSortIndex(a.name);
				const idxB = getSortIndex(b.name);
				if (idxA === idxB) return a.name.localeCompare(b.name, "ko-KR");
				return idxA - idxB;
			});
	}, [allStations]);

	const periodMultiplier = periodMode === "yearly" ? 12 : 1;

	// 측정소별 매칭 결과 및 사용량 계산
	const stationUsageRows = useMemo(() => {
		return nationalStations.map((station) => {
			const insts = parseStationArray<string>(station.instruments);
			const matched = matchStationRecipes(insts, customMonthlyL).filter(
				(m) =>
					selectedCategory === "전체" || m.recipe.category === selectedCategory,
			);

			// 조제용액별 L (recipeId -> { monthlyL, hasUnknown })
			const solutionMap = new Map<
				string,
				{ volumeL: number; hasValue: boolean; device: string }
			>();
			// 원시약별 투입량 (reagentNo -> { amount, hasUnknown })
			const rawMap = new Map<
				number,
				{ amount: number; used: boolean; hasUnknown: boolean }
			>();

			for (const item of matched) {
				const { recipe, matchedInstrument, monthlyL } = item;
				const hasVal = monthlyL !== null && monthlyL > 0;
				const vol = hasVal ? monthlyL * periodMultiplier : 0;

				const prevSol = solutionMap.get(recipe.id);
				solutionMap.set(recipe.id, {
					volumeL: (prevSol?.volumeL ?? 0) + vol,
					hasValue: (prevSol?.hasValue ?? false) || hasVal,
					device: matchedInstrument,
				});

				for (const ing of recipe.ingredients) {
					const prevRaw = rawMap.get(ing.reagentNo) ?? {
						amount: 0,
						used: false,
						hasUnknown: false,
					};
					const addedAmount =
						hasVal && recipe.batchVolumeL > 0
							? (ing.amount / recipe.batchVolumeL) * vol
							: 0;
					rawMap.set(ing.reagentNo, {
						amount: prevRaw.amount + addedAmount,
						used: true,
						hasUnknown: prevRaw.hasUnknown || monthlyL === null,
					});
				}
			}

			return {
				station,
				matchedCount: matched.length,
				solutionMap,
				rawMap,
			};
		});
	}, [nationalStations, customMonthlyL, selectedCategory, periodMultiplier]);

	// 현재 필터에서 실제로 1개 이상 측정소에 매칭된 원시약 열 목록
	const activeRawColumns = useMemo(() => {
		const usedNos = new Set<number>();
		for (const row of stationUsageRows) {
			for (const no of row.rawMap.keys()) {
				usedNos.add(no);
			}
		}
		return RAW_REAGENTS.filter((r) => usedNos.has(r.no));
	}, [stationUsageRows]);

	// 현재 필터에서 실제로 1개 이상 측정소에 매칭된 조제용액 열 목록
	const activeSolutionColumns = useMemo(() => {
		const usedIds = new Set<string>();
		for (const row of stationUsageRows) {
			for (const id of row.solutionMap.keys()) {
				usedIds.add(id);
			}
		}
		return MANUAL_RECIPES.filter((r) => usedIds.has(r.id));
	}, [stationUsageRows]);

	// 원시약별 전체 합계
	const rawTotals = useMemo(() => {
		const totals = new Map<number, number>();
		for (const row of stationUsageRows) {
			for (const [no, cell] of row.rawMap.entries()) {
				totals.set(no, (totals.get(no) ?? 0) + cell.amount);
			}
		}
		return totals;
	}, [stationUsageRows]);

	// 조제용액별 전체 합계
	const solutionTotals = useMemo(() => {
		const totals = new Map<string, number>();
		for (const row of stationUsageRows) {
			for (const [id, cell] of row.solutionMap.entries()) {
				totals.set(id, (totals.get(id) ?? 0) + cell.volumeL);
			}
		}
		return totals;
	}, [stationUsageRows]);

	// 그룹 1 / 그룹 2 합계 계산
	const groupTotals = useMemo(() => {
		const g1Raw = new Map<number, number>();
		const g2Raw = new Map<number, number>();
		const g1Sol = new Map<string, number>();
		const g2Sol = new Map<string, number>();
		const g1Lookup = new Set(group1Set);
		const g2Lookup = new Set(group2Set);

		for (const row of stationUsageRows) {
			const key = row.station.id || row.station.name;
			if (g1Lookup.has(key)) {
				for (const [no, cell] of row.rawMap.entries()) {
					g1Raw.set(no, (g1Raw.get(no) ?? 0) + cell.amount);
				}
				for (const [id, cell] of row.solutionMap.entries()) {
					g1Sol.set(id, (g1Sol.get(id) ?? 0) + cell.volumeL);
				}
			}
			if (g2Lookup.has(key)) {
				for (const [no, cell] of row.rawMap.entries()) {
					g2Raw.set(no, (g2Raw.get(no) ?? 0) + cell.amount);
				}
				for (const [id, cell] of row.solutionMap.entries()) {
					g2Sol.set(id, (g2Sol.get(id) ?? 0) + cell.volumeL);
				}
			}
		}
		return { g1Raw, g2Raw, g1Sol, g2Sol };
	}, [stationUsageRows, group1Set, group2Set]);

	// 제조법 탭 필터링
	const filteredRecipes = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		return MANUAL_RECIPES.filter((r) => {
			if (selectedCategory !== "전체" && r.category !== selectedCategory) {
				return false;
			}
			if (!q) return true;
			const ingText = r.ingredients
				.map((i) => RAW_REAGENT_MAP.get(i.reagentNo)?.nameKr ?? "")
				.join(" ");
			return (
				r.title.toLowerCase().includes(q) ||
				r.productName.toLowerCase().includes(q) ||
				r.deviceText.toLowerCase().includes(q) ||
				r.methodText.toLowerCase().includes(q) ||
				ingText.toLowerCase().includes(q)
			);
		});
	}, [selectedCategory, searchQuery]);

	// 원시약 리스트 필터링
	const filteredRawReagents = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return RAW_REAGENTS;
		return RAW_REAGENTS.filter(
			(r) =>
				r.nameKr.toLowerCase().includes(q) ||
				r.nameEn.toLowerCase().includes(q) ||
				r.formula.toLowerCase().includes(q) ||
				r.casNo.toLowerCase().includes(q),
		);
	}, [searchQuery]);

	// TSV 복사
	const handleCopyTsv = async () => {
		let lines: string[] = [];

		if (activeTab === "usage") {
			const periodLabel = periodMode === "yearly" ? "연간" : "월간";
			if (usageMode === "raw") {
				const headers = [
					"측정소",
					...activeRawColumns.map((r) => `${r.nameKr}(${r.unit}/${periodLabel})`),
				];
				lines.push(headers.join("\t"));
				for (const row of stationUsageRows) {
					const vals = activeRawColumns.map((col) => {
						const cell = row.rawMap.get(col.no);
						if (!cell) return "";
						if (cell.amount > 0) return Number(cell.amount.toFixed(2)).toString();
						return "사용(미기재)";
					});
					lines.push([row.station.name, ...vals].join("\t"));
				}
				if (group1Set.length > 0) {
					lines.push(
						[
							`그룹1 합계(${group1Set.length})`,
							...activeRawColumns.map((col) =>
								Number((groupTotals.g1Raw.get(col.no) ?? 0).toFixed(2)).toString(),
							),
						].join("\t"),
					);
				}
				if (group2Set.length > 0) {
					lines.push(
						[
							`그룹2 합계(${group2Set.length})`,
							...activeRawColumns.map((col) =>
								Number((groupTotals.g2Raw.get(col.no) ?? 0).toFixed(2)).toString(),
							),
						].join("\t"),
					);
				}
				lines.push(
					[
						"전체 합계",
						...activeRawColumns.map((col) =>
							Number((rawTotals.get(col.no) ?? 0).toFixed(2)).toString(),
						),
					].join("\t"),
				);
			} else {
				const headers = [
					"측정소",
					...activeSolutionColumns.map((r) => `${r.title}(L/${periodLabel})`),
				];
				lines.push(headers.join("\t"));
				for (const row of stationUsageRows) {
					const vals = activeSolutionColumns.map((col) => {
						const cell = row.solutionMap.get(col.id);
						if (!cell) return "";
						if (cell.hasValue) return Number(cell.volumeL.toFixed(2)).toString();
						return "사용(미기재)";
					});
					lines.push([row.station.name, ...vals].join("\t"));
				}
				lines.push(
					[
						"합계",
						...activeSolutionColumns.map((col) =>
							Number((solutionTotals.get(col.id) ?? 0).toFixed(2)).toString(),
						),
					].join("\t"),
				);
			}
		} else if (activeTab === "recipes") {
			lines.push(
				["항목", "시약명", "성과품", "사용시약", "제조방법", "사용기기", "보관방법"].join(
					"\t",
				),
			);
			for (const r of filteredRecipes) {
				const ings = r.ingredients
					.map((i) => {
						const raw = RAW_REAGENT_MAP.get(i.reagentNo);
						return raw ? `${raw.nameKr}(${raw.formula}, ${raw.purity})` : "";
					})
					.join(", ");
				lines.push(
					[
						r.category,
						r.title,
						r.productName,
						ings,
						r.methodText.replace(/\n/g, " / "),
						r.deviceText,
						r.storage,
					]
						.map((v) => v.replace(/\t|\r?\n/g, " "))
						.join("\t"),
				);
			}
		} else {
			lines.push(
				["No.", "시약명(국문)", "영문명", "화학식", "CAS No.", "분자량", "규격/순도", "성상"].join(
					"\t",
				),
			);
			for (const r of filteredRawReagents) {
				lines.push(
					[
						String(r.no),
						r.nameKr,
						r.nameEn,
						r.formula,
						r.casNo,
						r.molecularWeight,
						r.purity,
						r.state,
					].join("\t"),
				);
			}
		}

		try {
			await navigator.clipboard.writeText(lines.join("\n"));
			setCopied(true);
			toast.success("표를 클립보드에 복사했습니다. 엑셀/한글에 붙여넣기 하세요.");
			setTimeout(() => setCopied(false), 2000);
		} catch {
			toast.error("복사에 실패했습니다.");
		}
	};

	const periodUnit = periodMode === "yearly" ? "년" : "월";

	return (
		<div className="h-dvh w-full flex flex-col bg-[#f4f7fb] dark:bg-[#09090b] text-[#0f172a] dark:text-[#f8fafc] overflow-hidden">
			{/* 상단 헤더 */}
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
							시약 사용량 · 제조법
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
							사용량·제조법
						</span>
					</div>
					<ThemeToggle />
				</div>
			</header>

			{/* 서브 탭 및 컨트롤 바 */}
			<div className="px-3 sm:px-6 pt-3 pb-2 border-b border-[#d7dfe9] dark:border-[#2a2a32] bg-white/60 dark:bg-[#111115]/60 shrink-0 flex flex-col gap-2.5">
				<div className="flex flex-wrap items-center justify-between gap-2">
					{/* 메인 뷰 탭 */}
					<div className="flex items-center gap-1 p-1 rounded-xl bg-[#e8eef5] dark:bg-[#18181f] border border-[#d7dfe9] dark:border-[#2a2a32]">
						<button
							type="button"
							onClick={() => setActiveTab("usage")}
							className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
								activeTab === "usage"
									? "bg-white dark:bg-[#2563eb] text-[#0f172a] dark:text-white shadow-xs"
									: "text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white"
							}`}
						>
							<Table2 size={14} />
							측정소별 사용량
						</button>
						<button
							type="button"
							onClick={() => setActiveTab("recipes")}
							className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
								activeTab === "recipes"
									? "bg-white dark:bg-[#2563eb] text-[#0f172a] dark:text-white shadow-xs"
									: "text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white"
							}`}
						>
							<BookOpen size={14} />
							사용시약 제조법 ({MANUAL_RECIPES.length})
						</button>
						<button
							type="button"
							onClick={() => setActiveTab("raw")}
							className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
								activeTab === "raw"
									? "bg-white dark:bg-[#2563eb] text-[#0f172a] dark:text-white shadow-xs"
									: "text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white"
							}`}
						>
							<Beaker size={14} />
							원시약 리스트 ({RAW_REAGENTS.length})
						</button>
					</div>

					{/* 우측 액션 버튼 */}
					<div className="flex items-center gap-1.5">
						{activeTab === "usage" && (
							<>
								<Link
									href="/reagents/usage/matching"
									className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 transition-colors"
								>
									매칭 도식(임시)
								</Link>
								<button
									type="button"
									onClick={() => setIsConfigOpen(true)}
									className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-[#18181f] border border-[#d7dfe9] dark:border-[#2a2a32] text-[#334155] dark:text-[#e4e4e7] hover:bg-slate-50 dark:hover:bg-[#22222c] transition-colors"
								>
									<SlidersHorizontal size={13} />
									월간 소비량 설정
									{Object.keys(customMonthlyL).length > 0 && (
										<span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-blue-500 text-white text-[10px]">
											{Object.keys(customMonthlyL).length}
										</span>
									)}
								</button>
							</>
						)}
						<a
							href="/api/reagents/manual"
							download="수질자동측정기기_사용시약_제조법.xlsx"
							className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 transition-colors"
							title="사용시약 제조법 원본 엑셀 다운로드"
						>
							<Download size={13} />
							제조법 원본(.xlsx)
						</a>
						<button
							type="button"
							onClick={handleCopyTsv}
							className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2563eb] hover:bg-[#1d4ed8] text-white transition-colors shadow-xs"
						>
							{copied ? <Check size={13} /> : <Copy size={13} />}
							{copied ? "복사 완료" : "표 복사 (엑셀/한글)"}
						</button>
					</div>
				</div>

				{/* 2차 필터 줄 */}
				<div className="flex flex-wrap items-center justify-between gap-2">
					{activeTab !== "raw" ? (
						<div className="flex flex-wrap items-center gap-1">
							{["전체", ...MANUAL_CATEGORIES.filter((c) => activeTab === "recipes" || c !== "STD")].map(
								(cat) => (
									<button
										key={cat}
										type="button"
										onClick={() => setSelectedCategory(cat)}
										className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
											selectedCategory === cat
												? "bg-[#0f172a] dark:bg-white text-white dark:text-[#0f172a] border-transparent"
												: "bg-white dark:bg-[#16161c] text-[#64748b] dark:text-[#a1a1aa] border-[#d7dfe9] dark:border-[#2a2a32] hover:text-[#0f172a] dark:hover:text-white"
										}`}
									>
										{cat}
									</button>
								),
							)}
						</div>
					) : (
						<div className="text-xs text-[#64748b] dark:text-[#a1a1aa]">
							2027.01 매뉴얼 기준 원시약 40종 (CAS No., 분자량, 규격/순도)
						</div>
					)}

					{activeTab === "usage" ? (
						<div className="flex items-center gap-2">
							{/* 원시약 vs 조제용액 토글 */}
							<div className="flex items-center p-0.5 rounded-lg bg-[#e8eef5] dark:bg-[#18181f] border border-[#d7dfe9] dark:border-[#2a2a32] text-[11px] font-bold">
								<button
									type="button"
									onClick={() => setUsageMode("raw")}
									className={`px-2.5 py-1 rounded-md transition-all ${
										usageMode === "raw"
											? "bg-white dark:bg-[#27272a] text-[#0f172a] dark:text-white shadow-2xs"
											: "text-[#64748b] dark:text-[#a1a1aa]"
									}`}
								>
									원시약 환산 (g/mL)
								</button>
								<button
									type="button"
									onClick={() => setUsageMode("solution")}
									className={`px-2.5 py-1 rounded-md transition-all ${
										usageMode === "solution"
											? "bg-white dark:bg-[#27272a] text-[#0f172a] dark:text-white shadow-2xs"
											: "text-[#64748b] dark:text-[#a1a1aa]"
									}`}
								>
									조제용액 (L)
								</button>
							</div>

							{/* 월간 vs 연간 토글 */}
							<div className="flex items-center p-0.5 rounded-lg bg-[#e8eef5] dark:bg-[#18181f] border border-[#d7dfe9] dark:border-[#2a2a32] text-[11px] font-bold">
								<button
									type="button"
									onClick={() => setPeriodMode("monthly")}
									className={`px-2.5 py-1 rounded-md transition-all ${
										periodMode === "monthly"
											? "bg-white dark:bg-[#27272a] text-[#0f172a] dark:text-white shadow-2xs"
											: "text-[#64748b] dark:text-[#a1a1aa]"
									}`}
								>
									월간
								</button>
								<button
									type="button"
									onClick={() => setPeriodMode("yearly")}
									className={`px-2.5 py-1 rounded-md transition-all ${
										periodMode === "yearly"
											? "bg-white dark:bg-[#27272a] text-[#0f172a] dark:text-white shadow-2xs"
											: "text-[#64748b] dark:text-[#a1a1aa]"
									}`}
								>
									연간(×12)
								</button>
							</div>
						</div>
					) : (
						<div className="relative w-full sm:w-64">
							<Search
								size={14}
								className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8]"
							/>
							<input
								type="text"
								value={searchQuery}
								onChange={(e) => setSearchQuery(e.target.value)}
								placeholder="시약명, 화학식, 기기명 검색..."
								className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
							/>
						</div>
					)}
				</div>
			</div>

			{/* 메인 콘텐츠 영역 */}
			<main className="flex-1 min-h-0 overflow-hidden p-3 sm:p-4 lg:p-6 flex flex-col">
				{activeTab === "usage" && (
					<div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-[#111115] rounded-xl border border-[#d7dfe9] dark:border-[#2a2a32] overflow-hidden shadow-xs">
						{isLoadingStations ? (
							<div className="flex-1 flex items-center justify-center text-sm text-[#64748b]">
								측정소 기기 정보를 불러오는 중...
							</div>
						) : (
							<div className="flex-1 overflow-auto">
								<table className="w-full border-collapse text-xs">
									<thead className="sticky top-0 z-20 bg-[#f1f5f9] dark:bg-[#18181f] text-[#334155] dark:text-[#e4e4e7]">
										<tr>
											<th className="sticky left-0 z-30 bg-[#f1f5f9] dark:bg-[#18181f] px-3 py-2.5 text-left font-bold border-b border-r border-[#d7dfe9] dark:border-[#2a2a32] whitespace-nowrap min-w-[110px]">
												측정소 ({stationUsageRows.length})
											</th>
											<th
												className="px-2 py-2 text-center font-bold border-b border-r border-[#d7dfe9] dark:border-[#2a2a32] whitespace-nowrap w-12 text-blue-600 dark:text-blue-400"
												title="그룹 1 선택"
											>
												<div>그룹1</div>
												<div className="text-[10px] font-normal">({group1Set.length})</div>
											</th>
											<th
												className="px-2 py-2 text-center font-bold border-b border-r border-[#d7dfe9] dark:border-[#2a2a32] whitespace-nowrap w-12 text-emerald-600 dark:text-emerald-400"
												title="그룹 2 선택"
											>
												<div>그룹2</div>
												<div className="text-[10px] font-normal">({group2Set.length})</div>
											</th>
											{usageMode === "raw"
												? activeRawColumns.map((col) => (
														<th
															key={col.no}
															className="px-2.5 py-2 text-right font-bold border-b border-r border-[#d7dfe9] dark:border-[#2a2a32] whitespace-nowrap min-w-[96px]"
															title={`${col.nameEn} (${col.formula}, ${col.purity})`}
														>
															<div className="text-[11px]">{col.nameKr}</div>
															<div className="text-[10px] font-normal text-[#64748b] dark:text-[#a1a1aa]">
																{col.unit}/{periodUnit}
															</div>
														</th>
													))
												: activeSolutionColumns.map((col) => (
														<th
															key={col.id}
															className="px-2.5 py-2 text-right font-bold border-b border-r border-[#d7dfe9] dark:border-[#2a2a32] whitespace-nowrap min-w-[115px]"
															title={col.deviceText}
														>
															<div className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
																{col.category} · {col.manufacturer}
															</div>
															<div className="text-[11px]">{col.productName}</div>
															<div className="text-[10px] font-normal text-[#64748b] dark:text-[#a1a1aa]">
																L/{periodUnit}
															</div>
														</th>
													))}
										</tr>
									</thead>
									<tbody>
										{stationUsageRows.map((row) => {
											const stKey = row.station.id || row.station.name;
											const inG1 = group1Set.includes(stKey);
											const inG2 = group2Set.includes(stKey);
											return (
											<tr
												key={stKey}
												className="hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors"
											>
												<td className="sticky left-0 z-10 bg-white dark:bg-[#111115] px-3 py-2 font-semibold border-b border-r border-[#e2e8f0] dark:border-[#23232b] whitespace-nowrap">
													{row.station.name}
												</td>
												<td className="px-2 py-2 text-center border-b border-r border-[#e2e8f0] dark:border-[#23232b]">
													<input
														type="checkbox"
														checked={inG1}
														onChange={() => toggleGroupStation(1, stKey)}
														className="w-3.5 h-3.5 accent-blue-600 cursor-pointer"
														aria-label={`${row.station.name} 그룹1`}
													/>
												</td>
												<td className="px-2 py-2 text-center border-b border-r border-[#e2e8f0] dark:border-[#23232b]">
													<input
														type="checkbox"
														checked={inG2}
														onChange={() => toggleGroupStation(2, stKey)}
														className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
														aria-label={`${row.station.name} 그룹2`}
													/>
												</td>
												{usageMode === "raw"
													? activeRawColumns.map((col) => {
															const cell = row.rawMap.get(col.no);
															if (!cell) {
																return (
																	<td
																		key={col.no}
																		className="px-2.5 py-2 text-right text-[#cbd5e1] dark:text-[#3f3f46] border-b border-r border-[#e2e8f0] dark:border-[#23232b]"
																	>
																		-
																	</td>
																);
															}
															return (
																<td
																	key={col.no}
																	className="px-2.5 py-2 text-right font-mono border-b border-r border-[#e2e8f0] dark:border-[#23232b] whitespace-nowrap"
																>
																	{cell.amount > 0 ? (
																		<span className="font-semibold text-[#0f172a] dark:text-white">
																			{formatQty(cell.amount)}
																			{cell.hasUnknown && (
																				<span
																					className="ml-0.5 text-amber-500 text-[10px]"
																					title="일부 기기의 월간 소비량이 미기재 상태입니다"
																				>
																					+
																				</span>
																			)}
																		</span>
																	) : (
																		<span
																			className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-sans font-semibold"
																			title="월간 소비량 미기재 (상단 '월간 소비량 설정'에서 입력 가능)"
																		>
																			미기재
																		</span>
																	)}
																</td>
															);
														})
													: activeSolutionColumns.map((col) => {
															const cell = row.solutionMap.get(col.id);
															if (!cell) {
																return (
																	<td
																		key={col.id}
																		className="px-2.5 py-2 text-right text-[#cbd5e1] dark:text-[#3f3f46] border-b border-r border-[#e2e8f0] dark:border-[#23232b]"
																	>
																		-
																	</td>
																);
															}
															return (
																<td
																	key={col.id}
																	className="px-2.5 py-2 text-right font-mono border-b border-r border-[#e2e8f0] dark:border-[#23232b] whitespace-nowrap"
																	title={`매칭 기기: ${cell.device}`}
																>
																	{cell.hasValue ? (
																		<span className="font-semibold text-[#0f172a] dark:text-white">
																			{formatQty(cell.volumeL)}
																		</span>
																	) : (
																		<span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-sans font-semibold">
																			미기재
																		</span>
																	)}
																</td>
															);
														})}
											</tr>
											);
										})}
									</tbody>
									<tfoot className="sticky bottom-0 z-20 font-bold">
										<tr className="bg-blue-50 dark:bg-blue-950/80 text-blue-900 dark:text-blue-100">
											<td
												colSpan={3}
												className="sticky left-0 z-30 bg-blue-50 dark:bg-blue-950/90 px-3 py-2 border-t-2 border-r border-blue-300 dark:border-blue-800 whitespace-nowrap"
											>
												그룹 1 합계 ({group1Set.length}개소)
											</td>
											{usageMode === "raw"
												? activeRawColumns.map((col) => (
														<td
															key={col.no}
															className="px-2.5 py-2 text-right font-mono border-t-2 border-r border-blue-300 dark:border-blue-800 whitespace-nowrap"
														>
															{formatQty(groupTotals.g1Raw.get(col.no) ?? 0)}
														</td>
													))
												: activeSolutionColumns.map((col) => (
														<td
															key={col.id}
															className="px-2.5 py-2 text-right font-mono border-t-2 border-r border-blue-300 dark:border-blue-800 whitespace-nowrap"
														>
															{formatQty(groupTotals.g1Sol.get(col.id) ?? 0)}
														</td>
													))}
										</tr>
										<tr className="bg-emerald-50 dark:bg-emerald-950/80 text-emerald-900 dark:text-emerald-100">
											<td
												colSpan={3}
												className="sticky left-0 z-30 bg-emerald-50 dark:bg-emerald-950/90 px-3 py-2 border-t border-r border-emerald-300 dark:border-emerald-800 whitespace-nowrap"
											>
												그룹 2 합계 ({group2Set.length}개소)
											</td>
											{usageMode === "raw"
												? activeRawColumns.map((col) => (
														<td
															key={col.no}
															className="px-2.5 py-2 text-right font-mono border-t border-r border-emerald-300 dark:border-emerald-800 whitespace-nowrap"
														>
															{formatQty(groupTotals.g2Raw.get(col.no) ?? 0)}
														</td>
													))
												: activeSolutionColumns.map((col) => (
														<td
															key={col.id}
															className="px-2.5 py-2 text-right font-mono border-t border-r border-emerald-300 dark:border-emerald-800 whitespace-nowrap"
														>
															{formatQty(groupTotals.g2Sol.get(col.id) ?? 0)}
														</td>
													))}
										</tr>
										<tr className="bg-[#e8f0fe] dark:bg-[#172554] text-[#0f172a] dark:text-white">
											<td
												colSpan={3}
												className="sticky left-0 z-30 bg-[#e8f0fe] dark:bg-[#172554] px-3 py-2.5 border-t border-r border-[#93c5fd] dark:border-[#1d4ed8] whitespace-nowrap"
											>
												전체 합계
											</td>
											{usageMode === "raw"
												? activeRawColumns.map((col) => (
														<td
															key={col.no}
															className="px-2.5 py-2.5 text-right font-mono border-t border-r border-[#93c5fd] dark:border-[#1d4ed8] whitespace-nowrap"
														>
															{formatQty(rawTotals.get(col.no) ?? 0)}
														</td>
													))
												: activeSolutionColumns.map((col) => (
														<td
															key={col.id}
															className="px-2.5 py-2.5 text-right font-mono border-t border-r border-[#93c5fd] dark:border-[#1d4ed8] whitespace-nowrap"
														>
															{formatQty(solutionTotals.get(col.id) ?? 0)}
														</td>
													))}
										</tr>
									</tfoot>
								</table>
							</div>
						)}
						<div className="px-3 py-2 border-t border-[#e2e8f0] dark:border-[#23232b] bg-[#f8fafc] dark:bg-[#14141a] text-[11px] text-[#64748b] dark:text-[#a1a1aa] flex flex-wrap items-center justify-between gap-2">
							<span>
								※ 측정소 보유 기기(Supabase)와 2027.01 제조법 매뉴얼을 자동 매칭해 산출합니다.
							</span>
							<span>
								<span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-semibold mr-1">
									미기재
								</span>
								항목은 상단 <strong>월간 소비량 설정</strong>에서 L/월 값을 입력하면 즉시 합산됩니다.
							</span>
						</div>
					</div>
				)}

				{activeTab === "recipes" && (
					<div className="flex-1 min-h-0 overflow-auto">
						<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pb-4">
							{filteredRecipes.map((r) => (
								<div
									key={r.id}
									className="bg-white dark:bg-[#111115] rounded-xl border border-[#d7dfe9] dark:border-[#2a2a32] p-4 flex flex-col gap-2.5 shadow-2xs"
								>
									<div className="flex items-start justify-between gap-2">
										<div className="flex items-center gap-1.5 flex-wrap">
											<span
												className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${CATEGORY_BADGE_CLASS[r.category]}`}
											>
												{r.category}
											</span>
											<h3 className="text-sm font-bold text-[#0f172a] dark:text-white">
												{r.title}
											</h3>
										</div>
										<span className="text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa] shrink-0">
											{r.storage}
										</span>
									</div>

									<div className="text-xs space-y-1.5 text-[#334155] dark:text-[#d4d4d8]">
										<div>
											<span className="font-bold text-[#0f172a] dark:text-white">
												성과품:{" "}
											</span>
											{r.productName} (1배치 {r.batchVolumeL}L)
										</div>
										<div>
											<span className="font-bold text-[#0f172a] dark:text-white">
												사용시약:
											</span>
											<ul className="mt-0.5 pl-3 list-disc space-y-0.5 text-[11px]">
												{r.ingredients.map((ing) => {
													const raw = RAW_REAGENT_MAP.get(ing.reagentNo);
													return (
														<li key={`${r.id}-${ing.reagentNo}`}>
															{raw
																? `${raw.nameKr} (${raw.formula}, ${raw.purity}) — ${ing.amount}${raw.unit}`
																: `#${ing.reagentNo}`}
														</li>
													);
												})}
											</ul>
										</div>
										<div className="p-2.5 rounded-lg bg-[#f8fafc] dark:bg-[#18181f] border border-[#e2e8f0] dark:border-[#27272a] whitespace-pre-line text-[11px] leading-relaxed">
											{r.methodText}
										</div>
										<div className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
											<span className="font-semibold text-[#334155] dark:text-[#e4e4e7]">
												사용기기:{" "}
											</span>
											{r.deviceText}
										</div>
									</div>
								</div>
							))}
						</div>
					</div>
				)}

				{activeTab === "raw" && (
					<div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-[#111115] rounded-xl border border-[#d7dfe9] dark:border-[#2a2a32] overflow-hidden shadow-xs">
						<div className="flex-1 overflow-auto">
							<table className="w-full border-collapse text-xs">
								<thead className="sticky top-0 z-10 bg-[#f1f5f9] dark:bg-[#18181f] text-[#334155] dark:text-[#e4e4e7]">
									<tr>
										<th className="px-3 py-2.5 text-center font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32] w-12">
											No.
										</th>
										<th className="px-3 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
											시약명 (국문 / 영문)
										</th>
										<th className="px-3 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
											화학식
										</th>
										<th className="px-3 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
											CAS No.
										</th>
										<th className="px-3 py-2.5 text-right font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
											분자량
										</th>
										<th className="px-3 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
											규격/순도
										</th>
										<th className="px-3 py-2.5 text-center font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
											성상
										</th>
									</tr>
								</thead>
								<tbody>
									{filteredRawReagents.map((r) => (
										<tr
											key={r.no}
											className="hover:bg-slate-50 dark:hover:bg-[#18181f] border-b border-[#e2e8f0] dark:border-[#23232b]"
										>
											<td className="px-3 py-2 text-center font-mono text-[#64748b]">
												{r.no}
											</td>
											<td className="px-3 py-2">
												<div className="font-semibold text-[#0f172a] dark:text-white">
													{r.nameKr}
												</div>
												<div className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
													{r.nameEn}
												</div>
											</td>
											<td className="px-3 py-2 font-mono">{r.formula}</td>
											<td className="px-3 py-2 font-mono text-[#64748b] dark:text-[#a1a1aa]">
												{r.casNo}
											</td>
											<td className="px-3 py-2 text-right font-mono">
												{r.molecularWeight}
											</td>
											<td className="px-3 py-2">{r.purity}</td>
											<td className="px-3 py-2 text-center">
												<span
													className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
														r.state === "액체"
															? "bg-sky-500/10 text-sky-600 dark:text-sky-400"
															: "bg-slate-500/10 text-slate-600 dark:text-slate-300"
													}`}
												>
													{r.state} ({r.unit})
												</span>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</div>
				)}
			</main>

			{/* 월간 소비량 설정 모달 */}
			{isConfigOpen && (
				<div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
					<div className="bg-white dark:bg-[#111115] rounded-2xl border border-[#d7dfe9] dark:border-[#2a2a32] w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
						<div className="px-5 py-3.5 border-b border-[#e2e8f0] dark:border-[#23232b] flex items-center justify-between">
							<div>
								<h2 className="text-sm font-bold">기기별 월간 용액 소비량 설정 (L/월)</h2>
								<p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
									매뉴얼에 미기재된 항목을 입력하거나 기본값을 조정하면 표에 즉시 반영됩니다.
								</p>
							</div>
							<button
								type="button"
								onClick={() => setIsConfigOpen(false)}
								className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-[#1f1f27]"
							>
								<X size={16} />
							</button>
						</div>

						<div className="flex-1 overflow-auto p-4 space-y-2">
							{MANUAL_RECIPES.filter((r) => r.matchRules).map((r) => {
								const customVal = customMonthlyL[r.id];
								return (
									<div
										key={r.id}
										className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-[#f8fafc] dark:bg-[#18181f] border border-[#e2e8f0] dark:border-[#27272a]"
									>
										<div className="min-w-0">
											<div className="flex items-center gap-1.5">
												<span
													className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${CATEGORY_BADGE_CLASS[r.category]}`}
												>
													{r.category}
												</span>
												<span className="text-xs font-bold truncate">
													{r.title}
												</span>
											</div>
											<div className="text-[11px] text-[#64748b] dark:text-[#a1a1aa] truncate">
												{r.deviceText}
											</div>
										</div>
										<div className="flex items-center gap-1.5 shrink-0">
											<input
												type="number"
												step="0.1"
												min="0"
												value={customVal !== undefined ? customVal : ""}
												onChange={(e) =>
													updateCustomMonthly(r.id, e.target.value)
												}
												placeholder={
													r.defaultMonthlyL !== null
														? `기본 ${r.defaultMonthlyL}`
														: "미기재"
												}
												className="w-24 px-2 py-1 text-right text-xs font-mono rounded-lg bg-white dark:bg-[#111115] border border-[#cbd5e1] dark:border-[#3f3f46] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
											/>
											<span className="text-[11px] text-[#64748b] w-8">L/월</span>
										</div>
									</div>
								);
							})}
						</div>

						<div className="px-5 py-3 border-t border-[#e2e8f0] dark:border-[#23232b] flex items-center justify-between bg-[#f8fafc] dark:bg-[#14141a]">
							<button
								type="button"
								onClick={resetCustomMonthly}
								className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#64748b] hover:text-[#0f172a] dark:hover:text-white transition-colors"
							>
								<RotateCcw size={13} />
								기본값 초기화
							</button>
							<button
								type="button"
								onClick={() => setIsConfigOpen(false)}
								className="px-4 py-1.5 rounded-lg text-xs font-bold bg-[#2563eb] hover:bg-[#1d4ed8] text-white transition-colors"
							>
								닫기
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
