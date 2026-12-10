"use client";

import {
	AlertTriangle,
	ArrowLeft,
	ArrowRight,
	CheckCircle2,
	Database,
	Filter,
	FlaskConical,
	GitBranch,
	SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { parseStationArray, type Station } from "@/app/map/stationData";
import { NATIONAL_STATION_ORDER_NAMES } from "@/app/map/stations/stationOrder";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { useStations } from "@/utils/supabase/hooks";
import {
	MANUAL_RECIPES,
	matchStationRecipes,
} from "../../data/reagentManual";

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

export default function ReagentMatchingDiagramPage() {
	const { stations: allStations, isLoading } = useStations();
	const [showOnlyUnmatched, setShowOnlyUnmatched] = useState(false);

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

	const diagnostics = useMemo(() => {
		return nationalStations.map((station) => {
			const rawInsts = parseStationArray<string>(station.instruments);
			const activeInsts = rawInsts
				.map((s) => (typeof s === "string" ? s.trim() : ""))
				.filter(
					(s) =>
						s &&
						s !== "-" &&
						s !== "확인필요" &&
						!s.endsWith("(X)") &&
						!s.endsWith("(x)"),
				);
			const matched = matchStationRecipes(rawInsts, {});
			const matchedInstSet = new Set(matched.map((m) => m.matchedInstrument));
			const unmatchedInsts = activeInsts.filter((i) => !matchedInstSet.has(i));

			return {
				station,
				activeInsts,
				matched,
				matchedInstSet,
				unmatchedInsts,
			};
		});
	}, [nationalStations]);

	const filteredDiagnostics = useMemo(() => {
		if (!showOnlyUnmatched) return diagnostics;
		return diagnostics.filter((d) => d.unmatchedInsts.length > 0);
	}, [diagnostics, showOnlyUnmatched]);

	return (
		<div className="min-h-dvh w-full bg-[#f4f7fb] dark:bg-[#09090b] text-[#0f172a] dark:text-[#f8fafc] flex flex-col">
			{/* 헤더 */}
			<header className="h-14 px-4 lg:px-6 border-b border-[#d7dfe9] dark:border-[#2a2a32] bg-white/80 dark:bg-[#111115]/80 backdrop-blur-md flex items-center justify-between sticky top-0 z-20">
				<div className="flex items-center gap-2.5">
					<Link
						href="/reagents/usage"
						className="w-8 h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] hover:bg-black/5 dark:hover:bg-white/10 border border-[#d7dfe9] dark:border-[#2a2a32] flex items-center justify-center text-[#64748b] dark:text-[#a1a1aa]"
						aria-label="사용량 페이지로 돌아가기"
					>
						<ArrowLeft size={16} />
					</Link>
					<div className="flex items-center gap-2">
						<div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
							<GitBranch size={15} />
						</div>
						<div>
							<h1 className="text-sm font-bold leading-tight">
								시약 자동매칭 도식화 (임시 진단 페이지)
							</h1>
							<p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
								/reagents/usage/matching — Supabase 기기명 ↔ 2027.01 레시피 매칭 흐름
							</p>
						</div>
					</div>
				</div>
				<ThemeToggle />
			</header>

			<main className="max-w-7xl w-full mx-auto p-4 lg:p-6 space-y-6">
				{/* 1. 자동매칭 파이프라인 도식 */}
				<section className="bg-white dark:bg-[#111115] rounded-2xl border border-[#d7dfe9] dark:border-[#2a2a32] p-5 shadow-xs">
					<h2 className="text-sm font-bold mb-4 flex items-center gap-2">
						<GitBranch size={15} className="text-blue-600 dark:text-blue-400" />
						1. 자동매칭 처리 흐름 (Pipeline)
					</h2>
					<div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-stretch">
						<div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 flex flex-col gap-1.5">
							<div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300">
								<Database size={14} /> ① DB 측정소 로드
							</div>
							<p className="text-[11px] text-[#475569] dark:text-[#a1a1aa] leading-relaxed">
								Supabase <code>stations</code>에서 국가측정소(<code>type=&quot;station&quot;</code>)의{" "}
								<code>instruments[]</code> 배열을 실시간 조회
							</p>
						</div>

						<div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#18181f] border border-[#e2e8f0] dark:border-[#27272a] flex flex-col gap-1.5">
							<div className="flex items-center gap-1.5 text-xs font-bold">
								<Filter size={14} className="text-slate-600 dark:text-slate-300" /> ② 기기 전처리
							</div>
							<p className="text-[11px] text-[#475569] dark:text-[#a1a1aa] leading-relaxed">
								폐기 기기(<code>(X)</code>, <code>(x)</code>), 빈 값, <code>-</code>,{" "}
								<code>확인필요</code> 제외
							</p>
						</div>

						<div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 flex flex-col gap-1.5">
							<div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
								<CheckCircle2 size={14} /> ③ 키워드 매칭
							</div>
							<p className="text-[11px] text-[#475569] dark:text-[#a1a1aa] leading-relaxed">
								각 레시피의 <code>include</code> 중 하나 이상 포함 &amp;{" "}
								<code>exclude</code> 미포함 시 매칭 (대소문자 무시)
							</p>
						</div>

						<div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex flex-col gap-1.5">
							<div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
								<SlidersHorizontal size={14} /> ④ 월간 소비량 결정
							</div>
							<p className="text-[11px] text-[#475569] dark:text-[#a1a1aa] leading-relaxed">
								우선순위: <strong>사용자 설정값</strong> &gt;{" "}
								<strong>기기별 오버라이드</strong> &gt; <strong>레시피 기본값</strong>
							</p>
						</div>

						<div className="p-3.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900 flex flex-col gap-1.5">
							<div className="flex items-center gap-1.5 text-xs font-bold text-violet-700 dark:text-violet-300">
								<FlaskConical size={14} /> ⑤ 원시약 환산
							</div>
							<p className="text-[11px] text-[#475569] dark:text-[#a1a1aa] leading-relaxed">
								<code>(배치 투입량 / 배치 부피L) × 월간소비량L</code> 로 40종 원시약별 합산
							</p>
						</div>
					</div>
				</section>

				{/* 2. 실제 측정소별 매칭 결과 진단 */}
				<section className="bg-white dark:bg-[#111115] rounded-2xl border border-[#d7dfe9] dark:border-[#2a2a32] overflow-hidden shadow-xs">
					<div className="px-5 py-3.5 border-b border-[#e2e8f0] dark:border-[#23232b] flex flex-wrap items-center justify-between gap-2">
						<div>
							<h2 className="text-sm font-bold">
								2. 실제 측정소별 매칭 결과 ({nationalStations.length}개소)
							</h2>
							<p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
								초록색 = 레시피 매칭됨 / 회색 = 시약 미사용(일반항목·조류·VOCs 등) 또는 미매칭 기기
							</p>
						</div>
						<label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
							<input
								type="checkbox"
								checked={showOnlyUnmatched}
								onChange={(e) => setShowOnlyUnmatched(e.target.checked)}
								className="rounded"
							/>
							미매칭 기기가 있는 측정소만 보기
						</label>
					</div>

					{isLoading ? (
						<div className="p-8 text-center text-sm text-[#64748b]">
							측정소 데이터를 불러오는 중...
						</div>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full text-xs border-collapse">
								<thead className="bg-[#f1f5f9] dark:bg-[#18181f] text-[#334155] dark:text-[#e4e4e7]">
									<tr>
										<th className="px-4 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32] w-28">
											측정소
										</th>
										<th className="px-4 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
											DB 보유 기기 (instruments)
										</th>
										<th className="px-4 py-2.5 text-center font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32] w-10">
											<ArrowRight size={13} className="mx-auto" />
										</th>
										<th className="px-4 py-2.5 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
											매칭된 레시피 (월간 소비량)
										</th>
									</tr>
								</thead>
								<tbody>
									{filteredDiagnostics.map((d) => (
										<tr
											key={d.station.id || d.station.name}
											className="border-b border-[#e2e8f0] dark:border-[#23232b] align-top"
										>
											<td className="px-4 py-3 font-bold whitespace-nowrap">
												{d.station.name}
											</td>
											<td className="px-4 py-3">
												<div className="flex flex-wrap gap-1.5">
													{d.activeInsts.length === 0 ? (
														<span className="text-[#94a3b8]">등록 기기 없음</span>
													) : (
														d.activeInsts.map((inst) => {
															const isMatched = d.matchedInstSet.has(inst);
															return (
																<span
																	key={inst}
																	className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
																		isMatched
																			? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
																			: "bg-slate-100 dark:bg-[#1c1c24] text-[#64748b] dark:text-[#a1a1aa] border-[#e2e8f0] dark:border-[#2e2e38]"
																	}`}
																>
																	{inst}
																</span>
															);
														})
													)}
												</div>
											</td>
											<td className="px-2 py-3 text-center text-[#94a3b8]">→</td>
											<td className="px-4 py-3">
												<div className="flex flex-wrap gap-1.5">
													{d.matched.length === 0 ? (
														<span className="text-[#94a3b8] flex items-center gap-1">
															<AlertTriangle size={12} className="text-amber-500" />
															매칭 없음
														</span>
													) : (
														d.matched.map((m) => (
															<span
																key={`${m.recipe.id}-${m.matchedInstrument}`}
																className="px-2 py-0.5 rounded-md text-[11px] bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20"
																title={`매칭 기기: ${m.matchedInstrument}`}
															>
																<strong>{m.recipe.category}</strong> {m.recipe.title}{" "}
																<span className="opacity-75">
																	({m.monthlyL !== null ? `${m.monthlyL}L/월` : "미기재"})
																</span>
															</span>
														))
													)}
												</div>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</section>

				{/* 3. 레시피별 매칭 규칙표 */}
				<section className="bg-white dark:bg-[#111115] rounded-2xl border border-[#d7dfe9] dark:border-[#2a2a32] overflow-hidden shadow-xs">
					<div className="px-5 py-3.5 border-b border-[#e2e8f0] dark:border-[#23232b]">
						<h2 className="text-sm font-bold">
							3. 레시피별 키워드 매칭 규칙 (reagentManual.ts)
						</h2>
					</div>
					<div className="overflow-x-auto">
						<table className="w-full text-xs border-collapse">
							<thead className="bg-[#f1f5f9] dark:bg-[#18181f] text-[#334155] dark:text-[#e4e4e7]">
								<tr>
									<th className="px-3 py-2 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
										항목 / 레시피
									</th>
									<th className="px-3 py-2 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
										포함 키워드 (include)
									</th>
									<th className="px-3 py-2 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
										제외 키워드 (exclude)
									</th>
									<th className="px-3 py-2 text-left font-bold border-b border-[#d7dfe9] dark:border-[#2a2a32]">
										기본 소비량 / 오버라이드
									</th>
								</tr>
							</thead>
							<tbody>
								{MANUAL_RECIPES.filter((r) => r.matchRules).map((r) => (
									<tr
										key={r.id}
										className="border-b border-[#e2e8f0] dark:border-[#23232b]"
									>
										<td className="px-3 py-2 font-semibold whitespace-nowrap">
											<span className="text-blue-600 dark:text-blue-400 mr-1.5">
												[{r.category}]
											</span>
											{r.title}
										</td>
										<td className="px-3 py-2 font-mono text-[11px]">
											{r.matchRules?.include.join(", ")}
										</td>
										<td className="px-3 py-2 font-mono text-[11px] text-rose-600 dark:text-rose-400">
											{r.matchRules?.exclude?.join(", ") || "-"}
										</td>
										<td className="px-3 py-2 text-[11px]">
											{r.defaultMonthlyL !== null ? `${r.defaultMonthlyL} L/월` : "미기재"}
											{r.deviceMonthlyOverrides && (
												<span className="ml-2 text-[#64748b] dark:text-[#a1a1aa]">
													(
													{r.deviceMonthlyOverrides
														.map((o) => `${o.keyword}: ${o.monthlyL}L`)
														.join(", ")}
													)
												</span>
											)}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</section>
			</main>
		</div>
	);
}
