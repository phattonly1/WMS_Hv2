"use client";

import {
	AlertTriangle,
	ArrowLeft,
	BookOpen,
	ClipboardList,
	CloudUpload,
	FileSpreadsheet,
	FileText,
	Layers,
	Lock,
	PackageCheck,
	Scale,
	Unlock,
	Wallet,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import OtpGate from "@/components/OtpGate";
import { ThemeToggle } from "@/components/ThemeToggle";
import BomDiagramGuideTab from "./components/BomDiagramGuideTab";
import HandoverBriefingTab from "./components/HandoverBriefingTab";
import MasterItemModal from "./components/MasterItemModal";
import MobileStockView from "./components/MobileStockView";
import ProcurementWorkspaceTab, {
	type ListScopeFilter,
} from "./components/ProcurementWorkspaceTab";
import SpecTemplateTab from "./components/SpecTemplateTab";
import { downloadContractsXlsx, downloadSpecXlsx } from "./exportContracts";
import {
	type ActiveTab,
	type BomDataset,
	type BomPartItem,
	type ConsumableItem,
	createDefaultPlanState,
	formatWon,
	type HandoverPlanState,
	isDiscontinuedItem,
	type PlanLineEntry,
	parseBaseQty,
	resolveUnitPrice,
	STORAGE_KEY,
} from "./types";

export default function ContractsPage() {
	return (
		<OtpGate>
			<ContractsPageContent />
		</OtpGate>
	);
}

function ContractsPageContent() {
	const [items, setItems] = useState<ConsumableItem[]>([]);
	const [bomData, setBomData] = useState<BomDataset>({});
	const [loading, setLoading] = useState(true);
	const [isSavingDb, setIsSavingDb] = useState(false);
	const [isLocked, setIsLocked] = useState(true);

	useEffect(() => {
		try {
			const saved = window.localStorage.getItem("contracts_locked");
			if (saved === "0") setIsLocked(false);
		} catch {
			// ignore storage error
		}
	}, []);

	const handleToggleLock = useCallback(() => {
		setIsLocked((prev) => {
			const next = !prev;
			try {
				window.localStorage.setItem("contracts_locked", next ? "1" : "0");
			} catch {
				// ignore storage error
			}
			toast.info(next ? "편집이 잠겼습니다." : "편집 잠금이 해제되었습니다.");
			return next;
		});
	}, []);
	const [masterModalState, setMasterModalState] = useState<{
		open: boolean;
		item: ConsumableItem | null;
	}>({ open: false, item: null });
	const [isSavingMaster, setIsSavingMaster] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [isMobileBlocked, setIsMobileBlocked] = useState<boolean>(false);
	const [scrollProgress, setScrollProgress] = useState<number>(0);

	const [activeTab, setActiveTabState] = useState<ActiveTab>("briefing");
	const activeTabRef = useRef<ActiveTab>("briefing");
	const [plan, setPlan] = useState<HandoverPlanState | null>(null);

	// 탭 전환 시 브라우저 히스토리에 기록 (브라우저·마우스 뒤로가기 시 이전 탭으로 복귀)
	const setActiveTab = useCallback((nextTab: ActiveTab) => {
		if (activeTabRef.current === nextTab) return;
		activeTabRef.current = nextTab;
		setActiveTabState(nextTab);
		if (typeof window !== "undefined") {
			const url = new URL(window.location.href);
			if (nextTab === "briefing") {
				url.searchParams.delete("tab");
			} else {
				url.searchParams.set("tab", nextTab);
			}
			window.history.pushState({ contractsTab: nextTab }, "", url.toString());
		}
	}, []);

	useEffect(() => {
		const params = new URLSearchParams(window.location.search);
		const initialTab = params.get("tab");
		if (
			initialTab === "briefing" ||
			initialTab === "procurement" ||
			initialTab === "spec" ||
			initialTab === "bom"
		) {
			activeTabRef.current = initialTab;
			setActiveTabState(initialTab);
			window.history.replaceState(
				{ contractsTab: initialTab },
				"",
				window.location.href,
			);
		} else {
			activeTabRef.current = "briefing";
			window.history.replaceState(
				{ contractsTab: "briefing" },
				"",
				window.location.href,
			);
		}

		const handlePopState = (ev: PopStateEvent) => {
			const stateTab = (ev.state as { contractsTab?: ActiveTab } | null)
				?.contractsTab;
			if (
				stateTab === "briefing" ||
				stateTab === "procurement" ||
				stateTab === "spec" ||
				stateTab === "bom"
			) {
				activeTabRef.current = stateTab;
				setActiveTabState(stateTab);
				return;
			}
			const qTab = new URLSearchParams(window.location.search).get("tab");
			const fallbackTab: ActiveTab =
				qTab === "procurement" || qTab === "spec" || qTab === "bom"
					? qTab
					: "briefing";
			activeTabRef.current = fallbackTab;
			setActiveTabState(fallbackTab);
		};

		window.addEventListener("popstate", handlePopState);
		return () => window.removeEventListener("popstate", handlePopState);
	}, []);

	// 구매·예산 산출 탭 필터 상태
	const [selectedMfg, setSelectedMfg] = useState<string>("전체");
	const [selectedGroup, setSelectedGroup] = useState<string>("전체");
	const [selectedModel, setSelectedModel] = useState<string>("전체");
	const [scopeFilter, setScopeFilter] = useState<ListScopeFilter>("all");
	const [query, setQuery] = useState<string>("");

	// 도해·BOM 탭 포커스 상태
	const [activeBomModel, setActiveBomModel] = useState<string>("HATOX-2000");
	const [highlightPartCode, setHighlightPartCode] = useState<string | null>(
		null,
	);

	// 런처와 동일한 모바일/소형 뷰포트 감지 + /items, /docs와 동일한 스크롤 진행률 및 스크롤바 숨김 처리
	useEffect(() => {
		document.documentElement.classList.add("scrollbar-hide");
		document.body.classList.add("scrollbar-hide");

		const checkMobileEnv = () => {
			const uaMobile =
				/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
					navigator.userAgent,
				);
			const smallViewport = window.innerWidth < 1024;
			setIsMobileBlocked(uaMobile || smallViewport);
		};

		const handleScroll = () => {
			const maxScroll =
				document.documentElement.scrollHeight - window.innerHeight;
			if (maxScroll > 0) {
				const progress = Math.min(
					100,
					Math.max(0, Math.round((window.scrollY / maxScroll) * 100)),
				);
				setScrollProgress(progress);
			} else {
				setScrollProgress(0);
			}
		};

		checkMobileEnv();
		handleScroll();
		window.addEventListener("resize", checkMobileEnv);
		window.addEventListener("scroll", handleScroll, { passive: true });
		return () => {
			window.removeEventListener("resize", checkMobileEnv);
			window.removeEventListener("scroll", handleScroll);
			document.documentElement.classList.remove("scrollbar-hide");
			document.body.classList.remove("scrollbar-hide");
		};
	}, []);

	// 마스터 JSON + HSKorea 도해 JSON 병렬 로드 및 로컬스토리지 상태 복원
	useEffect(() => {
		let cancelled = false;
		Promise.all([
			fetch("/api/contracts/plan?id=price_master").then(async (res) => {
				if (!res.ok) {
					throw new Error(`마스터 데이터 로드 실패 (HTTP ${res.status})`);
				}
				const dbMaster = (await res.json()) as {
					plan: ConsumableItem[] | null;
				};
				if (!Array.isArray(dbMaster.plan)) {
					throw new Error("단가 마스터 데이터가 올바르지 않습니다.");
				}
				return dbMaster.plan.map((it) =>
					it.manufacturer === "윌로펌프" ? { ...it, manufacturer: "펌프" } : it,
				);
			}),
			fetch("/api/contracts/bom")
				.then(async (res) => {
					if (!res.ok) return {} as BomDataset;
					const dbBom = (await res.json()) as { bom: BomDataset | null };
					return dbBom.bom ?? ({} as BomDataset);
				})
				.catch(() => ({}) as BomDataset),
			fetch("/api/contracts/plan?id=default")
				.then((res) =>
					res.ok
						? (res.json() as Promise<{
								plan: Partial<HandoverPlanState> | null;
								updatedAt: string | null;
							}>)
						: { plan: null, updatedAt: null },
				)
				.catch(() => ({ plan: null, updatedAt: null })),
		])
			.then(([masterItems, bomJson, dbRes]) => {
				if (cancelled) return;
				setItems(masterItems);
				setBomData(bomJson);

				const defaultState = createDefaultPlanState(masterItems);
				const mergePlan = (
					parsed: Partial<HandoverPlanState>,
				): HandoverPlanState => {
					const mergedEntries = {
						...defaultState.entries,
						...(parsed.entries ?? {}),
					};
					if ((parsed.version ?? 1) < 2) {
						for (const item of masterItems) {
							const cur = mergedEntries[item.id];
							if (isDiscontinuedItem(item) && cur) {
								mergedEntries[item.id] = {
									...cur,
									selected: false,
								};
							}
						}
					}
					return {
						...defaultState,
						...parsed,
						version: 2,
						mfgMemos: {
							...defaultState.mfgMemos,
							...(parsed.mfgMemos ?? {}),
						},
						checkedActionIds: Array.isArray(parsed.checkedActionIds)
							? parsed.checkedActionIds
							: [],
						entries: mergedEntries,
					};
				};

				try {
					const raw = window.localStorage.getItem(STORAGE_KEY);
					const localParsed = raw
						? (JSON.parse(raw) as Partial<HandoverPlanState>)
						: null;
					const dbParsed = dbRes?.plan ?? null;

					const localTime = localParsed?.updatedAt
						? Date.parse(localParsed.updatedAt)
						: 0;
					const dbTime =
						dbParsed?.updatedAt || dbRes?.updatedAt
							? Date.parse(dbParsed?.updatedAt || dbRes?.updatedAt || "")
							: 0;

					if (dbParsed && (!localParsed || dbTime > localTime)) {
						const hydrated = mergePlan(dbParsed);
						setPlan(hydrated);
						try {
							window.localStorage.setItem(
								STORAGE_KEY,
								JSON.stringify(hydrated),
							);
						} catch {
							// ignore
						}
					} else if (localParsed) {
						setPlan(mergePlan(localParsed));
					} else {
						setPlan(defaultState);
					}
				} catch {
					setPlan(defaultState);
				}

				setLoading(false);
			})
			.catch((err: unknown) => {
				if (!cancelled) {
					setError(
						err instanceof Error
							? err.message
							: "데이터를 불러오지 못했습니다.",
					);
					setLoading(false);
				}
			});

		return () => {
			cancelled = true;
		};
	}, []);

	// plan 변경 시 localStorage 디바운스 자동 저장 (체크박스/입력 반응속도 개선)
	const saveTimerRef = useRef<number | null>(null);
	useEffect(() => {
		if (!plan || loading) return;
		if (saveTimerRef.current !== null) {
			window.clearTimeout(saveTimerRef.current);
		}
		saveTimerRef.current = window.setTimeout(() => {
			try {
				window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
			} catch {
				// ignore storage quota errors
			}
		}, 300);
		return () => {
			if (saveTimerRef.current !== null) {
				window.clearTimeout(saveTimerRef.current);
			}
		};
	}, [plan, loading]);

	const commitPlan = useCallback(
		(updater: (prev: HandoverPlanState) => HandoverPlanState) => {
			setPlan((prev) => {
				if (!prev) return prev;
				return {
					...updater(prev),
					updatedAt: new Date().toISOString(),
				};
			});
		},
		[],
	);

	const persistMasterItems = useCallback(
		async (nextItems: ConsumableItem[]) => {
			setIsSavingMaster(true);
			try {
				const res = await fetch("/api/contracts/plan?id=price_master", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ plan: nextItems }),
				});
				const data = (await res.json()) as { ok?: boolean; error?: string };
				if (!res.ok || !data.ok) {
					throw new Error(data.error || "단가 마스터 저장에 실패했습니다.");
				}
				setItems(nextItems);
				setMasterModalState({ open: false, item: null });
				toast.success("단가 마스터가 Supabase에 저장되었습니다.");
			} catch (err) {
				toast.error(
					err instanceof Error
						? err.message
						: "단가 마스터 저장 중 오류가 발생했습니다.",
				);
			} finally {
				setIsSavingMaster(false);
			}
		},
		[],
	);

	const handleSaveMasterItem = useCallback(
		(draft: Omit<ConsumableItem, "id">, existingId: number | null) => {
			if (existingId !== null) {
				const next = items.map((it) =>
					it.id === existingId ? { ...draft, id: existingId } : it,
				);
				void persistMasterItems(next);
			} else {
				const maxId = items.reduce((m, it) => (it.id > m ? it.id : m), 0);
				const newItem: ConsumableItem = { ...draft, id: maxId + 1 };
				void persistMasterItems([...items, newItem]);
			}
		},
		[items, persistMasterItems],
	);

	const handleDeleteMasterItem = useCallback(
		(id: number) => {
			const next = items.filter((it) => it.id !== id);
			void persistMasterItems(next);
		},
		[items, persistMasterItems],
	);

	const handleSaveToDb = useCallback(async () => {
		if (!plan || isSavingDb) return;
		setIsSavingDb(true);
		try {
			const payload: HandoverPlanState = {
				...plan,
				updatedAt: new Date().toISOString(),
			};
			const res = await fetch("/api/contracts/plan", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ plan: payload }),
			});
			const data = (await res.json()) as { ok?: boolean; error?: string };
			if (!res.ok || !data.ok) {
				throw new Error(data.error || "DB 저장에 실패했습니다.");
			}
			setPlan(payload);
			try {
				window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
			} catch {
				// ignore
			}
			toast.success("Supabase DB에 저장되었습니다.");
		} catch (err) {
			toast.error(
				err instanceof Error ? err.message : "DB 저장 중 오류가 발생했습니다.",
			);
		} finally {
			setIsSavingDb(false);
		}
	}, [plan, isSavingDb]);

	const handleUpdatePlanMeta = useCallback(
		(patch: Partial<HandoverPlanState>) => {
			commitPlan((prev) => ({ ...prev, ...patch }));
		},
		[commitPlan],
	);

	const handleUpdateMfgMemo = useCallback(
		(mfg: string, memo: string) => {
			commitPlan((prev) => ({
				...prev,
				mfgMemos: { ...prev.mfgMemos, [mfg]: memo },
			}));
		},
		[commitPlan],
	);

	const handleToggleCheckItem = useCallback(
		(id: string) => {
			commitPlan((prev) => {
				const exists = prev.checkedActionIds.includes(id);
				return {
					...prev,
					checkedActionIds: exists
						? prev.checkedActionIds.filter((x) => x !== id)
						: [...prev.checkedActionIds, id],
				};
			});
		},
		[commitPlan],
	);

	const handleUpdateEntry = useCallback(
		(id: number, patch: Partial<PlanLineEntry>) => {
			if (isLocked) {
				toast.info("편집 잠금 상태입니다. 상단 잠금 해제 버튼을 눌러주세요.");
				return;
			}
			const targetItem = items.find((i) => i.id === id);
			commitPlan((prev) => {
				const existing = prev.entries[id] ?? {
					selected: false,
					qty: parseBaseQty(targetItem?.baseQty ?? "1"),
					memo: "",
				};
				return {
					...prev,
					entries: {
						...prev.entries,
						[id]: { ...existing, ...patch },
					},
				};
			});
		},
		[commitPlan, items, isLocked],
	);

	const handleBulkToggleFiltered = useCallback(
		(filteredIds: number[], select: boolean) => {
			if (isLocked) {
				toast.info("편집 잠금 상태입니다. 상단 잠금 해제 버튼을 눌러주세요.");
				return;
			}
			commitPlan((prev) => {
				const nextEntries = { ...prev.entries };
				for (const id of filteredIds) {
					const item = items.find((x) => x.id === id);
					const cur = nextEntries[id] ?? {
						selected: false,
						qty: parseBaseQty(item?.baseQty ?? "1"),
						memo: "",
					};
					nextEntries[id] = { ...cur, selected: select };
				}
				return { ...prev, entries: nextEntries };
			});
		},
		[commitPlan, items, isLocked],
	);

	// BOM 부품코드 -> 대체품 매핑 사전
	const altPartMap = useMemo(() => {
		const map: Record<string, BomPartItem[]> = {};
		for (const modelObj of Object.values(bomData)) {
			for (const p of modelObj.partsMaster ?? []) {
				if (!p.partCode) continue;
				const bucket = map[p.partCode] ?? [];
				bucket.push(p);
				map[p.partCode] = bucket;
			}
		}
		return map;
	}, [bomData]);

	// 상단 글로벌 계약 KPI 집계
	const kpi = useMemo(() => {
		const priced26Total = items.filter((i) => i.price26 !== null).length;
		const pricedAnyTotal = items.filter(
			(i) => i.price26 !== null || i.price25 !== null,
		).length;

		let selectedCount = 0;
		let unpricedCount = 0;
		let supplyTotal = 0;

		if (plan) {
			for (const item of items) {
				const entry = plan.entries[item.id];
				const { price } = resolveUnitPrice(item, entry);
				const bid =
					entry?.bidPrice !== undefined
						? entry.bidPrice
						: (item.bidPrice ?? null);
				const effectivePrice = bid !== null ? bid : price;

				if (effectivePrice === null) {
					unpricedCount++;
				}
				if (!entry?.selected) continue;
				selectedCount++;
				if (effectivePrice !== null) {
					supplyTotal +=
						effectivePrice * (entry.qty ?? parseBaseQty(item.baseQty));
				}
			}
		}

		return {
			priced26Total,
			pricedAnyTotal,
			selectedCount,
			unpricedCount,
			supplyTotal,
			vatIncludedTotal: Math.round(supplyTotal * 1.1),
		};
	}, [items, plan]);

	// 탭 간 빠른 점프 핸들러
	const handleJumpToManufacturer = useCallback(
		(mfg: string, onlyUnpriced?: boolean) => {
			setSelectedMfg(mfg);
			setSelectedGroup("전체");
			setSelectedModel("전체");
			setScopeFilter(onlyUnpriced ? "unpriced" : "all");
			setQuery("");
			setActiveTab("procurement");
		},
		[setActiveTab],
	);

	const handleJumpToBomPart = useCallback(
		(model: string, partCode: string) => {
			const normalizedModel = model === "HATA-4000A" ? "HATA-4000" : model;
			setActiveBomModel(normalizedModel);
			setHighlightPartCode(partCode);
			setActiveTab("bom");
		},
		[setActiveTab],
	);

	const handleJumpToProcurementPart = useCallback(
		(partCode: string) => {
			setSelectedMfg("HSKorea");
			setSelectedGroup("전체");
			setSelectedModel("전체");
			setScopeFilter("all");
			setQuery(partCode);
			setActiveTab("procurement");
		},
		[setActiveTab],
	);

	// 모바일 또는 1024px 미만 환경: 현장 재고 파악 전용 모바일 뷰
	if (isMobileBlocked) {
		return (
			<MobileStockView
				items={items}
				plan={plan}
				loading={loading}
				isSavingDb={isSavingDb}
				onUpdateEntry={handleUpdateEntry}
				onSaveToDb={handleSaveToDb}
			/>
		);
	}

	return (
		<div className="min-h-dvh flex flex-col bg-[#f8fafc] dark:bg-[#09090b] text-[#0f172a] dark:text-[#f4f4f5] font-sans relative transition-colors">
			{/* /docs, /dashboard와 동일한 미세 도트 그리드 배경 */}
			<div
				className="fixed inset-0 pointer-events-none opacity-[0.03] dark:invert"
				style={{
					backgroundImage: "radial-gradient(#09090b 1px, transparent 1px)",
					backgroundSize: "20px 20px",
				}}
			/>

			{/* /items, /docs 정식 규격 상단 고정 내비게이션 헤더 (h-14 + 블러 + 2px 진행률 게이지) */}
			<header className="sticky top-0 h-14 px-4 lg:px-6 border-b border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] flex items-center justify-between gap-2 shrink-0 z-30 transition-colors overflow-x-hidden">
				<div
					className="absolute bottom-0 left-0 h-0.5 bg-[#2563eb] dark:bg-[#60a5fa] transition-all duration-150 ease-out pointer-events-none"
					style={{ width: `${scrollProgress}%` }}
				/>

				{/* 좌측: 뒤로가기(하위 탭→브리핑, 브리핑→대시보드) + 페이지 아이콘 배지 + 타이틀 */}
				<div className="flex items-center gap-2.5 min-w-0 shrink-0">
					{activeTab !== "briefing" ? (
						<button
							type="button"
							onClick={() => setActiveTab("briefing")}
							className="w-8 h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] hover:bg-[#e2e8f0] dark:hover:bg-[#222228] border border-[#e2e8f0] dark:border-[#222228] flex items-center justify-center text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-all active:scale-95 shrink-0"
							aria-label="계약 기준 · 브리핑으로 돌아가기"
							title="계약 기준 · 브리핑으로 돌아가기"
						>
							<ArrowLeft size={16} />
						</button>
					) : (
						<Link
							href="/dashboard"
							className="w-8 h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] hover:bg-[#e2e8f0] dark:hover:bg-[#222228] border border-[#e2e8f0] dark:border-[#222228] flex items-center justify-center text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-all active:scale-95 shrink-0"
							aria-label="대시보드로 돌아가기"
							title="대시보드로 돌아가기"
						>
							<ArrowLeft size={16} />
						</Link>
					)}
					<div className="flex items-center gap-2 min-w-0">
						<div className="w-8 h-8 rounded-lg bg-[#2563eb]/10 border border-[#2563eb]/20 text-[#2563eb] dark:text-[#60a5fa] flex items-center justify-center shrink-0">
							<ClipboardList size={15} strokeWidth={2.4} />
						</div>
						<h1 className="text-sm font-bold text-[#0f172a] dark:text-white tracking-tight truncate break-keep">
							구매계약
						</h1>
					</div>
				</div>

				{/* 중앙: 3개 워크스페이스 탭 전환 */}
				<nav className="flex items-center gap-1 rounded-lg bg-[#f1f5f9] dark:bg-[#09090b] p-1 border border-[#e2e8f0] dark:border-[#222228] min-w-0">
					{(
						[
							{ id: "briefing", label: "계약 기준 · 브리핑", icon: Scale },
							{ id: "procurement", label: "구매 · 예산 산출", icon: Layers },
							{ id: "spec", label: "과업내용서 템플릿", icon: FileText },
							{ id: "bom", label: "HSKorea 장비 도해", icon: BookOpen },
						] as const
					).map((tab) => {
						const Icon = tab.icon;
						const active = activeTab === tab.id;
						return (
							<button
								key={tab.id}
								type="button"
								onClick={() => setActiveTab(tab.id)}
								className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-bold transition-all whitespace-nowrap ${
									active
										? "bg-white dark:bg-[#16161c] text-[#2563eb] dark:text-[#60a5fa] shadow-xs"
										: "text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white"
								}`}
							>
								<Icon size={13} />
								<span>{tab.label}</span>
							</button>
						);
					})}
				</nav>

				{/* 우측: 잠금 토글 + DB 저장 + 엑셀 다운로드 + 테마 토글 */}
				<div className="flex items-center gap-1.5 shrink-0">
					<ThemeToggle />

					<button
						type="button"
						onClick={handleToggleLock}
						className={`h-8 px-2.5 xl:px-3 rounded-lg border text-xs font-bold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
							isLocked
								? "bg-[#fef2f2] dark:bg-[#ef4444]/15 border-[#ef4444]/40 text-[#dc2626] dark:text-[#f87171]"
								: "bg-[#f1f5f9] dark:bg-[#16161c] border-[#e2e8f0] dark:border-[#27272a] text-[#475569] dark:text-[#d4d4d8]"
						}`}
						title={
							isLocked
								? "편집 잠금 중 (클릭하여 해제)"
								: "편집 가능 (클릭하여 잠금)"
						}
					>
						{isLocked ? <Lock size={14} /> : <Unlock size={14} />}
						<span className="hidden lg:inline">
							{isLocked ? "잠금" : "해제됨"}
						</span>
					</button>

					<button
						type="button"
						onClick={handleSaveToDb}
						disabled={!plan || isSavingDb || isLocked}
						className="h-8 px-2.5 xl:px-3 rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] border border-[#10b981]/40 text-xs font-bold text-[#059669] dark:text-[#34d399] hover:bg-[#10b981]/10 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
						title="현재 작업 내용을 Supabase DB에 저장"
					>
						<CloudUpload size={14} />
						<span className="hidden lg:inline">
							{isSavingDb ? "저장 중..." : "DB 저장"}
						</span>
					</button>

					<button
						type="button"
						onClick={() => plan && downloadSpecXlsx(items, plan)}
						disabled={!plan || items.length === 0}
						className="h-8 px-2.5 xl:px-3 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white font-bold text-xs inline-flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap disabled:opacity-50"
						title="선정 품목 제조사별 물품 규격서(.xlsx) 다운로드"
					>
						<FileText size={14} />
						<span className="hidden lg:inline">규격서</span>
					</button>

					<button
						type="button"
						onClick={() => plan && downloadContractsXlsx(items, plan)}
						disabled={!plan || items.length === 0}
						className="h-8 px-2.5 xl:px-3 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white font-bold text-xs inline-flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap disabled:opacity-50"
						title="선정 품목 산출내역서(.xlsx) 다운로드"
					>
						<FileSpreadsheet size={14} />
						<span className="hidden lg:inline">산출내역서</span>
					</button>
				</div>
			</header>

			{/* 풀와이드 max-w-[1440px] 본문 레이아웃 (사이드바 제거) */}
			<div className="flex-1 max-w-[1440px] mx-auto w-full pt-4 px-4 relative z-10">
				<main className="min-w-0 pb-24 space-y-4">
					{/* 상단 컴팩트 KPI 요약 바 (구매 · 예산 산출 탭 전용) */}
					{activeTab === "procurement" && (
						<section className="grid grid-cols-4 gap-3">
							<div className="rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] p-3.5 shadow-sm">
								<div className="flex items-center justify-between text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
									<span>선택된 품목</span>
									<PackageCheck
										size={14}
										className="text-[#2563eb] dark:text-[#60a5fa]"
									/>
								</div>
								<p className="mt-1.5 tabular-nums text-lg font-bold text-[#0f172a] dark:text-white">
									{kpi.selectedCount.toLocaleString("ko-KR")}
									<span className="ml-1 text-xs font-normal text-[#64748b] dark:text-[#a1a1aa]">
										/ {items.length}종
									</span>
								</p>
							</div>

							<div className="rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] p-3.5 shadow-sm">
								<div className="flex items-center justify-between text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
									<span>예상 공급가액 (VAT별도)</span>
									<Wallet
										size={14}
										className="text-[#059669] dark:text-[#34d399]"
									/>
								</div>
								<p className="mt-1.5 tabular-nums text-lg font-bold text-[#059669] dark:text-[#34d399] truncate">
									{kpi.supplyTotal === 0 ? "0원" : formatWon(kpi.supplyTotal)}
								</p>
							</div>

							<div className="rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] p-3.5 shadow-sm">
								<div className="flex items-center justify-between text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
									<span>총 계약예상액 (VAT포함)</span>
									<span className="tabular-nums text-[10px] text-[#2563eb] dark:text-[#60a5fa] font-bold">
										26년단가 {kpi.priced26Total}종
									</span>
								</div>
								<p className="mt-1.5 tabular-nums text-lg font-bold text-[#0f172a] dark:text-white truncate">
									{kpi.vatIncludedTotal === 0
										? "0원"
										: formatWon(kpi.vatIncludedTotal)}
								</p>
							</div>

							<button
								type="button"
								onClick={() => {
									setSelectedMfg("전체");
									setSelectedGroup("전체");
									setSelectedModel("전체");
									setScopeFilter(kpi.unpricedCount > 0 ? "unpriced" : "priced");
									setActiveTab("procurement");
								}}
								className="rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] p-3.5 text-left shadow-sm transition-colors hover:border-[#2563eb]/50"
							>
								<div className="flex items-center justify-between text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
									<span>단가없음 품목</span>
									<AlertTriangle
										size={14}
										className={
											kpi.unpricedCount > 0
												? "text-[#f43f5e]"
												: "text-[#10b981]"
										}
									/>
								</div>
								<p
									className={`mt-1.5 tabular-nums text-lg font-bold ${
										kpi.unpricedCount > 0
											? "text-[#f43f5e] dark:text-[#f87171]"
											: "text-[#059669] dark:text-[#34d399]"
									}`}
								>
									{kpi.unpricedCount}
									<span className="ml-1 text-xs font-normal text-[#64748b] dark:text-[#a1a1aa]">
										건 {kpi.unpricedCount > 0 ? "(확인 →)" : "(완료)"}
									</span>
								</p>
							</button>
						</section>
					)}

					{/* 본문 콘텐츠 */}
					{loading || !plan ? (
						<div className="h-64 flex flex-col items-center justify-center rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] p-6 text-xs font-semibold text-[#64748b] dark:text-[#a1a1aa]">
							계약 마스터 단가표 및 장비 도해 데이터를 불러오는 중...
						</div>
					) : error ? (
						<div className="h-64 flex flex-col items-center justify-center rounded-2xl border border-[#f43f5e]/40 bg-white dark:bg-[#111115] p-6 text-xs font-semibold text-[#f43f5e]">
							오류: {error}
						</div>
					) : activeTab === "briefing" ? (
						<HandoverBriefingTab
							items={items}
							plan={plan}
							onUpdatePlanMeta={handleUpdatePlanMeta}
							onUpdateMfgMemo={handleUpdateMfgMemo}
							onToggleCheckItem={handleToggleCheckItem}
							onJumpToManufacturer={handleJumpToManufacturer}
							onOpenBomGuide={(model) => {
								if (model) setActiveBomModel(model);
								setHighlightPartCode(null);
								setActiveTab("bom");
							}}
						/>
					) : activeTab === "procurement" ? (
						<ProcurementWorkspaceTab
							items={items}
							plan={plan}
							altPartMap={altPartMap}
							selectedMfg={selectedMfg}
							onSelectMfg={setSelectedMfg}
							selectedGroup={selectedGroup}
							onSelectGroup={setSelectedGroup}
							selectedModel={selectedModel}
							onSelectModel={setSelectedModel}
							scopeFilter={scopeFilter}
							onChangeScopeFilter={setScopeFilter}
							query={query}
							onChangeQuery={setQuery}
							onUpdateEntry={handleUpdateEntry}
							onBulkToggleFiltered={handleBulkToggleFiltered}
							onJumpToBomPart={handleJumpToBomPart}
							onAddMasterItem={() => {
								if (isLocked) {
									toast.info(
										"편집 잠금 상태입니다. 상단 잠금 해제 버튼을 눌러주세요.",
									);
									return;
								}
								setMasterModalState({ open: true, item: null });
							}}
							onEditMasterItem={(item) => {
								if (isLocked) {
									toast.info(
										"편집 잠금 상태입니다. 상단 잠금 해제 버튼을 눌러주세요.",
									);
									return;
								}
								setMasterModalState({ open: true, item });
							}}
						/>
					) : activeTab === "spec" ? (
						<SpecTemplateTab />
					) : (
						<BomDiagramGuideTab
							bomData={bomData}
							activeModel={activeBomModel}
							highlightPartCode={highlightPartCode}
							onJumpToProcurementPart={handleJumpToProcurementPart}
						/>
					)}
				</main>
			</div>

			{/* 하단 플로팅 기기 전환 바 (장비 도해 탭 전용) */}
			{activeTab === "bom" && Object.keys(bomData).length > 0 && (
				<div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 rounded-2xl border border-[#cbd5e1] dark:border-[#27272a] bg-white/90 dark:bg-[#111115]/90 backdrop-blur-md px-3.5 py-2 shadow-lg flex items-center gap-1.5">
					<span className="text-[11px] font-bold text-[#64748b] dark:text-[#a1a1aa] mr-1 whitespace-nowrap">
						HSKorea 기기:
					</span>
					{Object.keys(bomData).map((modelKey) => {
						const active = activeBomModel === modelKey;
						return (
							<button
								key={modelKey}
								type="button"
								onClick={() => {
									setActiveBomModel(modelKey);
									setHighlightPartCode(null);
								}}
								className={`rounded-lg px-2.5 py-1 tabular-nums text-xs font-bold transition-colors whitespace-nowrap ${
									active
										? "bg-[#2563eb] text-white"
										: "bg-[#f1f5f9] dark:bg-[#16161c] text-[#475569] dark:text-[#d4d4d8] hover:text-[#0f172a] dark:hover:text-white"
								}`}
							>
								{modelKey}
							</button>
						);
					})}
				</div>
			)}

			{masterModalState.open && (
				<MasterItemModal
					item={masterModalState.item}
					defaultManufacturer={selectedMfg}
					saving={isSavingMaster}
					onClose={() => setMasterModalState({ open: false, item: null })}
					onSave={handleSaveMasterItem}
					onDelete={handleDeleteMasterItem}
				/>
			)}
		</div>
	);
}
