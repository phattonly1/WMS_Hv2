"use client";

import {
	AlertTriangle,
	ArrowLeft,
	CheckCircle2,
	GitCompare,
	RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { parseStationArray, type Station } from "@/app/map/stationData";
import OtpGate from "@/components/OtpGate";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useStations } from "@/utils/supabase/hooks";
import {
	MANUAL_CATEGORIES,
	MANUAL_RECIPES,
	type ManualRecipe,
	matchStationRecipes,
	RAW_REAGENT_MAP,
} from "../reagentManual";

interface ExcelManualRecipe {
	category: string;
	number: number;
	title: string;
	deviceText: string;
	methodText: string;
	storage: string;
}

const normalizeText = (s: string) =>
	s.replace(/\s+/g, " ").replace(/[·•]/g, "").trim().toLowerCase();

const formatPerLiterSummary = (recipe: ManualRecipe): string => {
	if (!recipe.ingredients.length || !recipe.batchVolumeL) return "-";
	return recipe.ingredients
		.map((ing) => {
			const raw = RAW_REAGENT_MAP.get(ing.reagentNo);
			const perL = ing.amount / recipe.batchVolumeL;
			const val =
				perL >= 10
					? Number(perL.toFixed(1))
					: perL >= 1
						? Number(perL.toFixed(2))
						: Number(perL.toFixed(3));
			return `${raw?.nameKr ?? `#${ing.reagentNo}`} ${val}${raw?.unit ?? ""}/L`;
		})
		.join(" · ");
};

export default function ReagentMatchingPage() {
	return (
		<OtpGate>
			<ReagentMatchingPageContent />
		</OtpGate>
	);
}

function ReagentMatchingPageContent() {
	const { stations: allStations, isLoading: isLoadingStations } = useStations();

	const [selectedCategory, setSelectedCategory] = useState<string>("전체");
	const [onlyDiff, setOnlyDiff] = useState<boolean>(false);

	const [excelRecipes, setExcelRecipes] = useState<ExcelManualRecipe[]>([]);
	const [isLoadingExcel, setIsLoadingExcel] = useState<boolean>(true);
	const [excelError, setExcelError] = useState<string | null>(null);

	const loadExcelRecipes = useCallback(async () => {
		setIsLoadingExcel(true);
		setExcelError(null);
		try {
			const res = await fetch("/api/reagents/manual?format=json", {
				cache: "no-store",
			});
			if (!res.ok) {
				throw new Error("원본 엑셀을 불러오지 못했습니다.");
			}
			const json = (await res.json()) as { recipes?: ExcelManualRecipe[] };
			setExcelRecipes(json.recipes ?? []);
		} catch (err) {
			setExcelError(err instanceof Error ? err.message : "원본 엑셀 파싱 오류");
		} finally {
			setIsLoadingExcel(false);
		}
	}, []);

	useEffect(() => {
		void loadExcelRecipes();
	}, [loadExcelRecipes]);

	// DB 고유 기기 목록 및 레시피별 매칭 맵
	const { deviceMatchingRows, matchedDevicesByRecipeId } = useMemo(() => {
		const byRecipe = new Map<string, { name: string; count: number }[]>();
		if (!allStations) {
			return { deviceMatchingRows: [], matchedDevicesByRecipeId: byRecipe };
		}

		const deviceCountMap = new Map<string, number>();
		const nationalStations = (allStations as Station[]).filter(
			(s) => s.type === "station",
		);

		for (const st of nationalStations) {
			const insts = parseStationArray<string>(st.instruments)
				.map((s) => (typeof s === "string" ? s.trim() : ""))
				.filter(
					(s) =>
						s &&
						s !== "-" &&
						s !== "확인필요" &&
						!s.endsWith("(X)") &&
						!s.endsWith("(x)"),
				);
			for (const inst of insts) {
				deviceCountMap.set(inst, (deviceCountMap.get(inst) ?? 0) + 1);
			}
		}

		const rows = Array.from(deviceCountMap.entries())
			.map(([deviceName, stationCount]) => {
				const matched = matchStationRecipes([deviceName], {});
				for (const { recipe } of matched) {
					const list = byRecipe.get(recipe.id) ?? [];
					list.push({ name: deviceName, count: stationCount });
					byRecipe.set(recipe.id, list);
				}
				return {
					deviceName,
					stationCount,
					isMatched: matched.length > 0,
				};
			})
			.sort((a, b) => a.deviceName.localeCompare(b.deviceName, "ko-KR"));

		return { deviceMatchingRows: rows, matchedDevicesByRecipeId: byRecipe };
	}, [allStations]);

	const unmatchedDevices = useMemo(
		() => deviceMatchingRows.filter((d) => !d.isMatched),
		[deviceMatchingRows],
	);

	// 페이지 데이터(MANUAL_RECIPES) vs 원본 엑셀(excelRecipes) 비교 + 매칭된 DB 기기 통합
	const compareRows = useMemo(() => {
		const excelMap = new Map<string, ExcelManualRecipe>();
		for (const item of excelRecipes) {
			excelMap.set(`${item.category}::${item.number}`, item);
		}

		const rows = MANUAL_RECIPES.map((pageItem) => {
			const key = `${pageItem.category}::${pageItem.number}`;
			const excelItem = excelMap.get(key) ?? null;
			excelMap.delete(key);

			const titleDiff = excelItem
				? normalizeText(pageItem.title) !== normalizeText(excelItem.title)
				: true;
			const deviceDiff = excelItem
				? normalizeText(pageItem.deviceText) !==
					normalizeText(excelItem.deviceText)
				: true;
			const methodDiff = excelItem
				? normalizeText(pageItem.methodText) !==
					normalizeText(excelItem.methodText)
				: true;

			return {
				key,
				category: pageItem.category,
				number: pageItem.number,
				pageItem,
				excelItem,
				matchedDevices: matchedDevicesByRecipeId.get(pageItem.id) ?? [],
				titleDiff,
				deviceDiff,
				methodDiff,
				hasDiff: !excelItem || titleDiff || deviceDiff || methodDiff,
			};
		});

		for (const [key, excelItem] of excelMap.entries()) {
			rows.push({
				key,
				category: excelItem.category as ManualRecipe["category"],
				number: excelItem.number,
				pageItem: null as unknown as ManualRecipe,
				excelItem,
				matchedDevices: [],
				titleDiff: true,
				deviceDiff: true,
				methodDiff: true,
				hasDiff: true,
			});
		}

		return rows;
	}, [excelRecipes, matchedDevicesByRecipeId]);

	const filteredCompareRows = useMemo(() => {
		return compareRows.filter((row) => {
			if (selectedCategory !== "전체" && row.category !== selectedCategory) {
				return false;
			}
			if (onlyDiff && !row.hasDiff) return false;
			return true;
		});
	}, [compareRows, selectedCategory, onlyDiff]);

	const compareStats = useMemo(() => {
		const total = compareRows.length;
		const diffCount = compareRows.filter((r) => r.hasDiff).length;
		return {
			total,
			matchCount: total - diffCount,
			diffCount,
		};
	}, [compareRows]);

	const matchedDeviceCount =
		deviceMatchingRows.length - unmatchedDevices.length;

	return (
		<div className="min-h-screen w-full bg-[#f4f7fb] dark:bg-[#09090b] text-[#0f172a] dark:text-[#f8fafc] flex flex-col">
			{/* 상단 헤더 */}
			<header className="sticky top-0 z-20 h-14 px-3 sm:px-6 border-b border-[#d7dfe9] dark:border-[#2a2a32] bg-white/85 dark:bg-[#111115]/85 backdrop-blur-md flex items-center justify-between gap-2">
				<div className="flex items-center gap-2.5 min-w-0">
					<Link
						href="/dashboard"
						className="w-8 h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] hover:bg-black/5 dark:hover:bg-white/10 border border-[#d7dfe9] dark:border-[#2a2a32] flex items-center justify-center text-[#64748b] dark:text-[#a1a1aa] shrink-0"
						aria-label="대시보드로 돌아가기"
					>
						<ArrowLeft size={16} />
					</Link>
					<div className="flex items-center gap-2 min-w-0">
						<div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[#2563eb] flex items-center justify-center shrink-0">
							<GitCompare size={15} />
						</div>
						<div className="min-w-0">
							<h1 className="text-sm font-bold truncate">
								웹 데이터 · 엑셀 원본 대조 및 기기 매칭
							</h1>
							<p className="text-[10px] text-[#64748b] dark:text-[#a1a1aa] truncate">
								웹 데이터(reagentManual.ts) vs 엑셀
								원본(수질자동측정기기_사용시약_제조법.xlsx)
							</p>
						</div>
					</div>
				</div>

				<div className="flex items-center gap-1.5 shrink-0">
					<div className="flex items-center p-0.5 rounded-xl bg-[#f1f5f9] dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] text-[11px] font-bold">
						<Link
							href="/reagents"
							className="px-2.5 py-1 rounded-lg text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-colors"
						>
							주문 시트
						</Link>
						<Link
							href="/reagents/usage"
							className="px-2.5 py-1 rounded-lg text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-colors"
						>
							사용량·제조법
						</Link>
						<span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#2563eb] text-[#0f172a] dark:text-white shadow-2xs">
							매칭기준
						</span>
					</div>
					<button
						type="button"
						onClick={() => void loadExcelRecipes()}
						className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] hover:bg-slate-50 dark:hover:bg-[#22222c] cursor-pointer"
					>
						<RefreshCw
							size={12}
							className={isLoadingExcel ? "animate-spin" : ""}
						/>
						원본 다시 읽기
					</button>
					<ThemeToggle />
				</div>
			</header>

			<main className="flex-1 max-w-[1440px] w-full mx-auto p-3 sm:p-6 space-y-4">
				{/* 데이터 출처 범례 */}
				<div className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#111115] border border-[#d7dfe9] dark:border-[#2a2a32] text-[11px] text-[#475569] dark:text-[#a1a1aa] flex flex-wrap items-center gap-x-4 gap-y-1">
					<span>
						<strong className="text-blue-600 dark:text-blue-400">
							웹 데이터
						</strong>{" "}
						: 주문 시트·사용량 계산에 실제 반영되는 데이터 (
						<code className="font-mono text-[10.5px]">reagentManual.ts</code>)
					</span>
					<span>
						<strong className="text-[#0f172a] dark:text-white">
							엑셀 원본
						</strong>{" "}
						: 다운로드용 제조법 원본 파일 (
						<code className="font-mono text-[10.5px]">
							수질자동측정기기_사용시약_제조법.xlsx
						</code>
						)
					</span>
				</div>

				{/* 통합 요약 카드 */}
				<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
					<div className="p-3.5 rounded-xl bg-white dark:bg-[#111115] border border-[#d7dfe9] dark:border-[#2a2a32]">
						<div className="text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
							원본 대조 (전체)
						</div>
						<div className="text-xl font-black mt-0.5 tabular-nums">
							{compareStats.total}종
						</div>
					</div>
					<div className="p-3.5 rounded-xl bg-white dark:bg-[#111115] border border-emerald-500/30">
						<div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
							원본 일치 / 차이
						</div>
						<div className="text-xl font-black mt-0.5 tabular-nums">
							<span className="text-emerald-600 dark:text-emerald-400">
								{compareStats.matchCount}
							</span>
							<span className="text-sm text-[#94a3b8] mx-1">/</span>
							<span
								className={
									compareStats.diffCount > 0
										? "text-rose-600 dark:text-rose-400"
										: "text-[#64748b]"
								}
							>
								{compareStats.diffCount}
							</span>
						</div>
					</div>
					<div className="p-3.5 rounded-xl bg-white dark:bg-[#111115] border border-blue-500/30">
						<div className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
							DB 기기 매칭됨
						</div>
						<div className="text-xl font-black text-blue-600 dark:text-blue-400 mt-0.5 tabular-nums">
							{isLoadingStations ? "-" : `${matchedDeviceCount}종`}
						</div>
					</div>
					<div className="p-3.5 rounded-xl bg-white dark:bg-[#111115] border border-amber-500/30">
						<div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
							DB 미매칭 기기
						</div>
						<div className="text-xl font-black text-amber-600 dark:text-amber-400 mt-0.5 tabular-nums">
							{isLoadingStations ? "-" : `${unmatchedDevices.length}종`}
						</div>
					</div>
				</div>

				{/* 미매칭 DB 기기 알림 박스 */}
				{!isLoadingStations && unmatchedDevices.length > 0 && (
					<div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-2">
						<div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
							<AlertTriangle size={14} />
							<span>
								제조법에 매칭되지 않은 DB 기기 ({unmatchedDevices.length}종)
							</span>
						</div>
						<div className="flex flex-wrap gap-1.5">
							{unmatchedDevices.map((d) => (
								<span
									key={d.deviceName}
									className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-[#16161c] border border-amber-500/30 text-[11px] font-semibold"
								>
									{d.deviceName}{" "}
									<span className="text-[#64748b] font-normal">
										({d.stationCount}대)
									</span>
								</span>
							))}
						</div>
					</div>
				)}

				{excelError && (
					<div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-semibold">
						{excelError}
					</div>
				)}

				{/* 필터 바 */}
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex flex-wrap items-center gap-1">
						{["전체", ...MANUAL_CATEGORIES].map((cat) => (
							<button
								key={cat}
								type="button"
								onClick={() => setSelectedCategory(cat)}
								className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
									selectedCategory === cat
										? "bg-[#0f172a] dark:bg-white text-white dark:text-[#0f172a] border-transparent"
										: "bg-white dark:bg-[#16161c] text-[#64748b] dark:text-[#a1a1aa] border-[#d7dfe9] dark:border-[#2a2a32]"
								}`}
							>
								{cat}
							</button>
						))}
					</div>

					<label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer select-none">
						<input
							type="checkbox"
							checked={onlyDiff}
							onChange={(e) => setOnlyDiff(e.target.checked)}
							className="rounded border-slate-300"
						/>
						원본 차이 있는 항목만 보기
					</label>
				</div>

				{/* 통합 비교 테이블 */}
				<div className="bg-white dark:bg-[#111115] rounded-xl border border-[#d7dfe9] dark:border-[#2a2a32] overflow-hidden shadow-xs">
					<div className="overflow-x-auto">
						<table className="w-full border-collapse text-xs">
							<thead className="bg-[#f1f5f9] dark:bg-[#18181f] text-[#334155] dark:text-[#e4e4e7]">
								<tr>
									<th className="px-3 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32] w-24">
										항목 / 상태
									</th>
									<th className="px-3 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32] w-44">
										시약명
									</th>
									<th className="px-3 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32] w-48">
										매칭된 DB 기기
									</th>
									<th className="px-3 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
										기기명 (웹 데이터 vs 엑셀 원본)
									</th>
									<th className="px-3 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
										제조법 · 1L당 사용량 (웹 데이터 vs 엑셀 원본)
									</th>
								</tr>
							</thead>
							<tbody>
								{isLoadingExcel ? (
									<tr>
										<td
											colSpan={5}
											className="py-12 text-center text-[#64748b]"
										>
											원본 엑셀을 분석하는 중...
										</td>
									</tr>
								) : filteredCompareRows.length === 0 ? (
									<tr>
										<td
											colSpan={5}
											className="py-12 text-center text-[#64748b]"
										>
											표시할 항목이 없습니다.
										</td>
									</tr>
								) : (
									filteredCompareRows.map((row) => (
										<tr
											key={row.key}
											className={`border-b border-[#e2e8f0] dark:border-[#23232b] align-top ${
												row.hasDiff
													? "bg-rose-500/[0.03] dark:bg-rose-500/[0.05]"
													: ""
											}`}
										>
											<td className="px-3 py-2.5 whitespace-nowrap">
												<div className="font-bold text-[#0f172a] dark:text-white">
													{row.category} #{row.number}
												</div>
												{row.hasDiff ? (
													<span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
														<AlertTriangle size={10} />
														차이 있음
													</span>
												) : (
													<span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
														<CheckCircle2 size={10} />
														일치
													</span>
												)}
											</td>
											<td className="px-3 py-2.5">
												<div className="font-bold text-[#0f172a] dark:text-white">
													{row.pageItem?.title ?? "(페이지 없음)"}
												</div>
												{row.titleDiff && row.excelItem && (
													<div className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
														원본: {row.excelItem.title}
													</div>
												)}
											</td>
											<td className="px-3 py-2.5">
												{row.matchedDevices.length > 0 ? (
													<div className="flex flex-wrap gap-1">
														{row.matchedDevices.map((dev) => (
															<span
																key={dev.name}
																className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-700 dark:text-blue-300 text-[10.5px] font-medium"
															>
																{dev.name} ({dev.count})
															</span>
														))}
													</div>
												) : (
													<span className="text-[#94a3b8] text-[11px]">-</span>
												)}
											</td>
											<td className="px-3 py-2.5 space-y-1">
												<div>
													<span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mr-1">
														웹 데이터
													</span>
													<span>{row.pageItem?.deviceText || "-"}</span>
												</div>
												<div
													className={
														row.deviceDiff
															? "text-rose-600 dark:text-rose-400 font-semibold"
															: "text-[#64748b] dark:text-[#a1a1aa]"
													}
												>
													<span className="text-[10px] font-bold mr-1">
														엑셀 원본
													</span>
													<span>{row.excelItem?.deviceText || "(없음)"}</span>
												</div>
											</td>
											<td className="px-3 py-2.5 space-y-1">
												<div>
													<span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 mr-1">
														웹 데이터
													</span>
													<span className="whitespace-pre-line">
														{row.pageItem?.methodText || "-"}
													</span>
												</div>
												{row.pageItem && (
													<div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
														1L당: {formatPerLiterSummary(row.pageItem)}
													</div>
												)}
												<div
													className={
														row.methodDiff
															? "text-rose-600 dark:text-rose-400 font-semibold"
															: "text-[#64748b] dark:text-[#a1a1aa]"
													}
												>
													<span className="text-[10px] font-bold mr-1">
														엑셀 원본
													</span>
													<span>{row.excelItem?.methodText || "(없음)"}</span>
												</div>
											</td>
										</tr>
									))
								)}
							</tbody>
						</table>
					</div>
				</div>
			</main>
		</div>
	);
}
