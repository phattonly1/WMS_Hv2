"use client";

import { ArrowLeft, Download, FlaskConical } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { parseStationArray, type Station } from "@/app/map/stationData";
import { NATIONAL_STATION_ORDER_NAMES } from "@/app/map/stations/stationOrder";
import OtpGate from "@/components/OtpGate";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useStations } from "@/utils/supabase/hooks";
import { matchStationRecipes, RAW_REAGENTS } from "../reagentManual";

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

const formatQty = (val: number) => {
	if (val === 0) return "-";
	if (val >= 100) return Math.round(val).toLocaleString("ko-KR");
	if (val >= 10) return Number(val.toFixed(1)).toLocaleString("ko-KR");
	return Number(val.toFixed(2)).toLocaleString("ko-KR");
};

export default function ReagentUsageAndManualPage() {
	return (
		<OtpGate>
			<ReagentUsageAndManualPageContent />
		</OtpGate>
	);
}

function ReagentUsageAndManualPageContent() {
	const { stations: allStations, isLoading: isLoadingStations } = useStations();

	// 2개 그룹 체크 상태 (stationKey -> boolean)
	const [group1Set, setGroup1Set] = useState<string[]>([]);
	const [group2Set, setGroup2Set] = useState<string[]>([]);

	useEffect(() => {
		try {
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

	// 측정소별 월간 사용량 계산
	const stationUsageRows = useMemo(() => {
		return nationalStations.map((station) => {
			const insts = parseStationArray<string>(station.instruments);
			const matched = matchStationRecipes(insts, {});

			const rawMap = new Map<number, number>();

			for (const { recipe, monthlyL } of matched) {
				if (monthlyL === null) continue;
				const batches = monthlyL / recipe.batchVolumeL;
				for (const ing of recipe.ingredients) {
					const qty = ing.amount * batches;
					rawMap.set(ing.reagentNo, (rawMap.get(ing.reagentNo) ?? 0) + qty);
				}
			}

			return {
				station,
				rawMap,
			};
		});
	}, [nationalStations]);

	// 활성 원시약 컬럼
	const activeRawColumns = useMemo(() => {
		const usedNos = new Set<number>();
		for (const row of stationUsageRows) {
			for (const [no, val] of row.rawMap.entries()) {
				if (val > 0) usedNos.add(no);
			}
		}
		return RAW_REAGENTS.filter((r) => usedNos.has(r.no));
	}, [stationUsageRows]);

	// 월간 합계
	const rawTotals = useMemo(() => {
		const map = new Map<number, number>();
		for (const row of stationUsageRows) {
			for (const [no, val] of row.rawMap.entries()) {
				map.set(no, (map.get(no) ?? 0) + val);
			}
		}
		return map;
	}, [stationUsageRows]);

	// 그룹별 월간 소계
	const groupSubtotals = useMemo(() => {
		const g1Raw = new Map<number, number>();
		const g2Raw = new Map<number, number>();

		const g1Lookup = new Set(group1Set);
		const g2Lookup = new Set(group2Set);

		for (const row of stationUsageRows) {
			const key = String(row.station.id ?? row.station.name);
			if (g1Lookup.has(key)) {
				for (const [no, val] of row.rawMap.entries()) {
					g1Raw.set(no, (g1Raw.get(no) ?? 0) + val);
				}
			}
			if (g2Lookup.has(key)) {
				for (const [no, val] of row.rawMap.entries()) {
					g2Raw.set(no, (g2Raw.get(no) ?? 0) + val);
				}
			}
		}
		return { g1Raw, g2Raw };
	}, [stationUsageRows, group1Set, group2Set]);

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
							주문 시트
						</Link>
						<span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#2563eb] text-[#0f172a] dark:text-white shadow-2xs">
							사용량·제조법
						</span>
						<Link
							href="/reagents/matching"
							className="hidden lg:inline-block px-2.5 py-1 rounded-lg text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-colors"
						>
							매칭기준
						</Link>
					</div>
					<a
						href="/api/reagents/manual"
						download="수질자동측정기기_사용시약_제조법.xlsx"
						className="hidden sm:flex h-8 px-2.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-bold text-xs items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
						title="사용시약 제조법 원본 엑셀 다운로드"
					>
						<Download size={13} />
						<span>제조법 원본(.xlsx)</span>
					</a>
					<ThemeToggle />
				</div>
			</header>

			{/* 메인 콘텐츠: 모바일은 엑셀 다운로드 전용, PC는 원시약 환산 표 */}
			<main className="flex-1 min-h-0 overflow-hidden p-3 sm:p-4 lg:p-5 flex flex-col gap-3">
				{/* 모바일 전용 뷰 */}
				<div className="lg:hidden flex-1 flex items-center justify-center p-4">
					<div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111115] border border-[#d7dfe9] dark:border-[#2a2a32] p-6 text-center space-y-4 shadow-sm">
						<div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
							<Download size={22} />
						</div>
						<div className="space-y-1">
							<h2 className="text-base font-bold text-[#0f172a] dark:text-white">
								사용시약 제조법(2027.01)
							</h2>
							<p className="text-xs text-[#64748b] dark:text-[#a1a1aa] break-keep">
								모바일에서는 제조법 원본 엑셀 다운로드만 제공됩니다. 측정소별
								원시약 환산표는 PC 화면에서 확인해 주세요.
							</p>
						</div>
						<a
							href="/api/reagents/manual"
							download="수질자동측정기기_사용시약_제조법.xlsx"
							className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors active:scale-95"
						>
							<Download size={16} />
							<span>제조법 원본(.xlsx) 다운로드</span>
						</a>
					</div>
				</div>

				{/* PC 전용 원시약 환산 표 */}
				{isLoadingStations ? (
					<div className="hidden lg:flex flex-1 items-center justify-center text-sm text-[#64748b]">
						측정소 기기 정보를 불러오는 중...
					</div>
				) : (
					<section className="hidden lg:flex flex-1 min-h-0 flex-col bg-white dark:bg-[#111115] rounded-xl border border-[#d7dfe9] dark:border-[#2a2a32] overflow-hidden shadow-xs">
						<div className="px-3 py-2 border-b border-[#e2e8f0] dark:border-[#23232b] bg-[#f8fafc] dark:bg-[#14141a] flex items-center justify-between shrink-0">
							<h2 className="text-xs font-bold text-[#0f172a] dark:text-white">
								원시약 환산 사용량 (g / mL · 월간 기준)
							</h2>
							<span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
								활성 원시약 {activeRawColumns.length}종
							</span>
						</div>
						<div className="flex-1 overflow-auto">
							<table className="w-full border-collapse text-xs">
								<thead className="sticky top-0 z-20 bg-[#f1f5f9] dark:bg-[#18181f] text-[#334155] dark:text-[#e4e4e7]">
									<tr>
										<th className="sticky left-0 z-30 bg-[#f1f5f9] dark:bg-[#18181f] px-3 py-2 text-left font-bold border-b border-r border-[#d7dfe9] dark:border-[#2a2a32] whitespace-nowrap min-w-[110px]">
											측정소 ({stationUsageRows.length})
										</th>
										<th className="px-2 py-1.5 text-center font-bold border-b border-r border-[#d7dfe9] dark:border-[#2a2a32] whitespace-nowrap w-12 text-blue-600 dark:text-blue-400">
											<div>그룹1</div>
											<div className="text-[10px] font-normal">
												({group1Set.length})
											</div>
										</th>
										<th className="px-2 py-1.5 text-center font-bold border-b border-r border-[#d7dfe9] dark:border-[#2a2a32] whitespace-nowrap w-12 text-emerald-600 dark:text-emerald-400">
											<div>그룹2</div>
											<div className="text-[10px] font-normal">
												({group2Set.length})
											</div>
										</th>
										{activeRawColumns.map((col) => (
											<th
												key={col.no}
												className="px-2.5 py-1.5 text-right font-bold border-b border-r border-[#d7dfe9] dark:border-[#2a2a32] whitespace-nowrap min-w-[82px]"
												title={`${col.nameKr} (${col.formula})`}
											>
												<div className="text-[11px] leading-tight">
													{col.nameKr}
												</div>
												<div className="text-[10px] font-normal text-[#64748b] dark:text-[#a1a1aa]">
													({col.unit})
												</div>
											</th>
										))}
									</tr>
								</thead>
								<tbody>
									{stationUsageRows.map(({ station, rawMap }) => {
										const stKey = String(station.id ?? station.name);
										const inG1 = group1Set.includes(stKey);
										const inG2 = group2Set.includes(stKey);
										return (
											<tr
												key={stKey}
												className="hover:bg-blue-50/40 dark:hover:bg-blue-950/20 border-b border-[#e2e8f0] dark:border-[#23232b]"
											>
												<td className="sticky left-0 z-10 bg-white dark:bg-[#111115] px-3 py-1.5 font-semibold border-r border-[#d7dfe9] dark:border-[#2a2a32] whitespace-nowrap">
													{station.name}
												</td>
												<td className="px-2 py-1.5 text-center border-r border-[#e2e8f0] dark:border-[#23232b]">
													<input
														type="checkbox"
														checked={inG1}
														onChange={() => toggleGroupStation(1, stKey)}
														className="w-3.5 h-3.5 accent-blue-600 cursor-pointer"
													/>
												</td>
												<td className="px-2 py-1.5 text-center border-r border-[#e2e8f0] dark:border-[#23232b]">
													<input
														type="checkbox"
														checked={inG2}
														onChange={() => toggleGroupStation(2, stKey)}
														className="w-3.5 h-3.5 accent-emerald-600 cursor-pointer"
													/>
												</td>
												{activeRawColumns.map((col) => {
													const val = rawMap.get(col.no) ?? 0;
													return (
														<td
															key={col.no}
															className={`px-2.5 py-1.5 text-right font-mono border-r border-[#e2e8f0] dark:border-[#23232b] whitespace-nowrap ${
																val > 0
																	? "text-[#0f172a] dark:text-[#f8fafc]"
																	: "text-[#cbd5e1] dark:text-[#3f3f46]"
															}`}
														>
															{formatQty(val)}
														</td>
													);
												})}
											</tr>
										);
									})}
								</tbody>
								<tfoot className="sticky bottom-0 z-20 font-bold">
									{group1Set.length > 0 && (
										<tr className="bg-blue-50/95 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300">
											<td
												colSpan={3}
												className="sticky left-0 z-30 bg-blue-50/95 dark:bg-blue-950/60 px-3 py-1.5 border-t border-r border-[#cbd5e1] dark:border-[#2e3a59] whitespace-nowrap"
											>
												그룹1 소계 ({group1Set.length}개소 · 월)
											</td>
											{activeRawColumns.map((col) => (
												<td
													key={col.no}
													className="px-2.5 py-1.5 text-right font-mono border-t border-r border-[#cbd5e1] dark:border-[#2e3a59] whitespace-nowrap"
												>
													{formatQty(groupSubtotals.g1Raw.get(col.no) ?? 0)}
												</td>
											))}
										</tr>
									)}
									{group2Set.length > 0 && (
										<tr className="bg-emerald-50/95 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
											<td
												colSpan={3}
												className="sticky left-0 z-30 bg-emerald-50/95 dark:bg-emerald-950/60 px-3 py-1.5 border-t border-r border-[#cbd5e1] dark:border-[#1f3d32] whitespace-nowrap"
											>
												그룹2 소계 ({group2Set.length}개소 · 월)
											</td>
											{activeRawColumns.map((col) => (
												<td
													key={col.no}
													className="px-2.5 py-1.5 text-right font-mono border-t border-r border-[#cbd5e1] dark:border-[#1f3d32] whitespace-nowrap"
												>
													{formatQty(groupSubtotals.g2Raw.get(col.no) ?? 0)}
												</td>
											))}
										</tr>
									)}
									<tr className="bg-[#e2e8f0] dark:bg-[#1e293b] text-[#0f172a] dark:text-white">
										<td
											colSpan={3}
											className="sticky left-0 z-30 bg-[#e2e8f0] dark:bg-[#1e293b] px-3 py-1.5 border-t border-r border-[#cbd5e1] dark:border-[#334155] whitespace-nowrap"
										>
											월간 합계
										</td>
										{activeRawColumns.map((col) => (
											<td
												key={col.no}
												className="px-2.5 py-1.5 text-right font-mono border-t border-r border-[#cbd5e1] dark:border-[#334155] whitespace-nowrap"
											>
												{formatQty(rawTotals.get(col.no) ?? 0)}
											</td>
										))}
									</tr>
									<tr className="bg-[#dbeafe] dark:bg-[#1e3a5f] text-[#1e3a8a] dark:text-blue-200">
										<td
											colSpan={3}
											className="sticky left-0 z-30 bg-[#dbeafe] dark:bg-[#1e3a5f] px-3 py-1.5 border-t border-r border-[#93c5fd] dark:border-[#1d4ed8] whitespace-nowrap"
										>
											연간 합계 (×12)
										</td>
										{activeRawColumns.map((col) => (
											<td
												key={col.no}
												className="px-2.5 py-1.5 text-right font-mono border-t border-r border-[#93c5fd] dark:border-[#1d4ed8] whitespace-nowrap"
											>
												{formatQty((rawTotals.get(col.no) ?? 0) * 12)}
											</td>
										))}
									</tr>
								</tfoot>
							</table>
						</div>
					</section>
				)}
			</main>
		</div>
	);
}
