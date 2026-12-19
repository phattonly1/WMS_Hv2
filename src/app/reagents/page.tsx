"use client";

import {
	ArrowLeft,
	ChevronRight,
	Download,
	FlaskConical,
	Plus,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { NATIONAL_STATION_ORDER_NAMES } from "@/app/map/stations/stationOrder";
import {
	deleteReagentSheet2026,
	type ReagentOrderSheet2026,
	updateReagentCell2026,
	upsertReagentSheetMeta2026,
} from "@/app/reagents/actions";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useReagentSheets2026, useStations } from "@/utils/supabase/hooks";
import DesktopReagentWorkspace from "./components/DesktopReagentWorkspace";
import MobileReagentBottomBar from "./components/MobileReagentBottomBar";
import ReagentAmountModal from "./components/ReagentAmountModal";
import ReagentRecipeDetailModal from "./components/ReagentRecipeDetailModal";
import ReagentSheetMetaModal from "./components/ReagentSheetMetaModal";
import {
	getMobileReagentLabel,
	parseCellExpression,
	type ReagentRowSpec,
	SUMMARY_SHEET_ID,
} from "./constants";
import { downloadStyledReagentXlsx } from "./exportReagentXlsx";
import {
	computeGroupGreenRows,
	MANUAL_ORDER_SPECS,
	type StationGroupConfig,
} from "./reagentManual";

/**
 * 2026년 담당 측정소 그룹 편성 (용역 9개소 제외, 7개 그룹 17개소)
 */
const HARDCODED_STATION_GROUPS_2026: {
	name: string;
	stationNames: string[];
}[] = [
	{ name: "여강원", stationNames: ["여주", "강천", "원주"] },
	{ name: "서의화", stationNames: ["서상", "의암호", "화천"] },
	{ name: "구가", stationNames: ["가평", "구리"] },
	{ name: "신한", stationNames: ["신천", "한탄강"] },
	{ name: "진유오", stationNames: ["진위천", "유천", "오성"] },
	{ name: "복능", stationNames: ["능서", "복하천"] },
	{ name: "경양", stationNames: ["경안천", "양평"] },
];

export default function ReagentsPage() {
	const {
		sheets: fetchedSheets,
		isLoading: isFetchingSheets,
		refresh: refreshSheetsData,
	} = useReagentSheets2026();
	const { stations: allDbStations, isLoading: isFetchingStations } =
		useStations();

	const [sheets, setSheets] = useState<ReagentOrderSheet2026[]>([]);
	const [selectedSheetId, setSelectedSheetId] =
		useState<string>(SUMMARY_SHEET_ID);
	const [mobileGroup, setMobileGroup] = useState<string | null>(null);

	const [editingTarget, setEditingTarget] = useState<{
		row: ReagentRowSpec;
		person: string;
		rawVal: string;
	} | null>(null);
	const [recipeRow, setRecipeRow] = useState<ReagentRowSpec | null>(null);
	const [savingCell, setSavingCell] = useState<boolean>(false);

	const [isSheetModalOpen, setIsSheetModalOpen] = useState<boolean>(false);
	const [editingSheetId, setEditingSheetId] = useState<string | undefined>(
		undefined,
	);
	const [sheetTitle, setSheetTitle] = useState<string>("");
	const [sheetDeadline, setSheetDeadline] = useState<string>("");
	const [sheetDelivery, setSheetDelivery] = useState<string>("");
	const [savingSheet, setSavingSheet] = useState<boolean>(false);

	useEffect(() => {
		if (fetchedSheets) {
			setSheets(fetchedSheets);
		}
	}, [fetchedSheets]);

	useEffect(() => {
		if (sheets.length > 0 && selectedSheetId === SUMMARY_SHEET_ID) {
			const latest = sheets[sheets.length - 1];
			if (latest) setSelectedSheetId(latest.id);
		}
	}, [sheets, selectedSheetId]);

	const loadSheets = useCallback(
		async (preferredSheetId?: string) => {
			const updated = await refreshSheetsData();
			if (updated) {
				setSheets(updated);
				if (preferredSheetId) {
					setSelectedSheetId(preferredSheetId);
				} else if (updated.length > 0) {
					setSelectedSheetId((prev) => {
						if (prev === SUMMARY_SHEET_ID) return SUMMARY_SHEET_ID;
						if (updated.some((s) => s.id === prev)) return prev;
						const latest = updated[updated.length - 1];
						return latest ? latest.id : SUMMARY_SHEET_ID;
					});
				} else {
					setSelectedSheetId(SUMMARY_SHEET_ID);
				}
			}
		},
		[refreshSheetsData],
	);

	// 모바일 브라우저/하드웨어 뒤로가기 시 대시보드 이탈 대신 측정소 선택 화면으로 복귀
	useEffect(() => {
		const handlePopState = () => {
			setMobileGroup(null);
		};
		window.addEventListener("popstate", handlePopState);
		return () => window.removeEventListener("popstate", handlePopState);
	}, []);

	const isSummaryView = selectedSheetId === SUMMARY_SHEET_ID;

	const currentSheet = useMemo(() => {
		if (isSummaryView) return null;
		return (
			sheets.find((s) => s.id === selectedSheetId) ??
			sheets[sheets.length - 1] ??
			null
		);
	}, [sheets, selectedSheetId, isSummaryView]);

	const handleSelectMobileGroup = (groupName: string) => {
		if (isSummaryView && sheets.length > 0) {
			const latest = sheets[sheets.length - 1];
			if (latest) setSelectedSheetId(latest.id);
		}
		if (!mobileGroup && typeof window !== "undefined") {
			window.history.pushState({ mobileGroup: groupName }, "");
		}
		setMobileGroup(groupName);
	};

	const handleResetMobileGroup = () => {
		if (!mobileGroup) return;
		setMobileGroup(null);
		if (typeof window !== "undefined" && window.history.state?.mobileGroup) {
			window.history.back();
		}
	};

	const dbNationalStations = useMemo(() => {
		const orderIndex = new Map(
			NATIONAL_STATION_ORDER_NAMES.map((name, i) => [name, i]),
		);
		return allDbStations
			.filter((s) => s.type === "station")
			.sort((a, b) => {
				const ia = orderIndex.get(a.name) ?? 999;
				const ib = orderIndex.get(b.name) ?? 999;
				return ia !== ib ? ia - ib : a.name.localeCompare(b.name, "ko");
			});
	}, [allDbStations]);

	const activeGroups: StationGroupConfig[] = useMemo(() => {
		return HARDCODED_STATION_GROUPS_2026.map((g, idx) => ({
			year: 2026,
			name: g.name,
			stationNames: g.stationNames,
			sortOrder: idx,
		}));
	}, []);

	const groupNames = useMemo(
		() => activeGroups.map((g) => g.name),
		[activeGroups],
	);

	const greenRowsByGroup = useMemo(
		() => computeGroupGreenRows(activeGroups, dbNationalStations),
		[activeGroups, dbNationalStations],
	);

	const specRows: ReagentRowSpec[] = useMemo(() => {
		const used = new Set<string>([
			"tp-10",
			"std-1",
			"std-2",
			"std-3",
			"std-4",
			"bio-1",
			"bio-2",
			"bio-3",
		]);
		for (const ids of Object.values(greenRowsByGroup)) {
			for (const id of ids) used.add(id);
		}
		return MANUAL_ORDER_SPECS.filter((r) => used.has(r.id));
	}, [greenRowsByGroup]);

	// 전체 누적 합계 시트 계산 (데스크톱용)
	const summaryCells = useMemo(() => {
		const acc: Record<string, Record<string, number>> = {};
		for (const row of specRows) {
			const rowAcc: Record<string, number> = {};
			for (const g of groupNames) rowAcc[g] = 0;
			acc[row.id] = rowAcc;
		}
		for (const sheet of sheets) {
			for (const row of specRows) {
				const rowData = sheet.cells[row.id];
				const rowAcc = acc[row.id];
				if (!rowData || !rowAcc) continue;
				for (const g of groupNames) {
					const raw = rowData[g];
					if (!raw) continue;
					const { total } = parseCellExpression(raw, row.defaultVolume);
					if (total > 0) {
						rowAcc[g] = Number(((rowAcc[g] || 0) + total).toFixed(2));
					}
				}
			}
		}
		return acc;
	}, [sheets, specRows, groupNames]);

	const columnTotals = useMemo(() => {
		const totals: Record<string, number> = {};
		let grandTotal = 0;
		for (const g of groupNames) totals[g] = 0;

		for (const row of specRows) {
			for (const g of groupNames) {
				const val = isSummaryView
					? summaryCells[row.id]?.[g] || 0
					: currentSheet?.cells[row.id]?.[g]
						? parseCellExpression(
								currentSheet.cells[row.id]?.[g],
								row.defaultVolume,
							).total
						: 0;
				totals[g] = Number(((totals[g] || 0) + val).toFixed(2));
				grandTotal = Number((grandTotal + val).toFixed(2));
			}
		}
		return { totals, grandTotal };
	}, [isSummaryView, summaryCells, currentSheet, specRows, groupNames]);

	// 모바일에서 선택된 담당자의 녹색 셀 시약 목록만 추출
	const mobileGroupRows = useMemo(() => {
		if (!mobileGroup) return [];
		const allowedIds = new Set(greenRowsByGroup[mobileGroup] || []);
		return specRows.filter((row) => allowedIds.has(row.id));
	}, [mobileGroup, greenRowsByGroup, specRows]);

	// 모바일에서 (제조사 + 측정항목) 단위로 트레이 그룹화 후, 합이 3개 이하인 인접 트레이는 한 줄(3열)로 병합
	const mobileGroupedBlocks = useMemo(() => {
		const MOBILE_CAT_ORDER: Record<string, number> = {
			TOC: 0,
			TN: 1,
			TP: 2,
			Phenol: 3,
			중금속: 4,
			기타: 5,
		};
		const sorted = [...mobileGroupRows].sort(
			(a, b) =>
				(MOBILE_CAT_ORDER[a.category] ?? 9) -
				(MOBILE_CAT_ORDER[b.category] ?? 9),
		);

		const groups: {
			key: string;
			category: string;
			companyLabel: string;
			rows: ReagentRowSpec[];
		}[] = [];

		for (const row of sorted) {
			const { companyBadge } = getMobileReagentLabel(row);
			const companyLabel = companyBadge || "";
			const groupKey = `${companyLabel}-${row.category}`;
			const last = groups[groups.length - 1];
			if (!last || last.key !== groupKey) {
				groups.push({
					key: groupKey,
					category: row.category,
					companyLabel,
					rows: [row],
				});
			} else {
				last.rows.push(row);
			}
		}

		const blocks: (typeof groups)[] = [];
		let idx = 0;
		while (idx < groups.length) {
			const current = groups[idx];
			const next = groups[idx + 1];
			if (current && next && current.rows.length + next.rows.length <= 3) {
				blocks.push([current, next]);
				idx += 2;
			} else if (current) {
				blocks.push([current]);
				idx += 1;
			} else {
				idx += 1;
			}
		}
		return blocks;
	}, [mobileGroupRows]);

	// 모바일 및 데스크톱 셀 입력 모달 오픈
	const handleOpenCellModal = (row: ReagentRowSpec, person: string) => {
		if (isSummaryView) {
			toast.info(
				"누적 합계 뷰에서는 직접 수정할 수 없습니다. 좌측에서 주문 회차를 선택해주세요.",
			);
			return;
		}
		const activeTargetSheet = currentSheet ?? sheets[sheets.length - 1];
		if (!activeTargetSheet) return;

		const rawVal = activeTargetSheet.cells[row.id]?.[person] || "";
		setEditingTarget({ row, person, rawVal });
	};

	const handleSaveCell = async (
		row: ReagentRowSpec,
		groupName: string,
		nextValue: string,
		totalL: number,
	) => {
		const activeTargetSheet = currentSheet ?? sheets[sheets.length - 1];
		if (!activeTargetSheet) return;
		setSavingCell(true);

		const targetSheetId = activeTargetSheet.id;
		setSheets((prev) =>
			prev.map((s) => {
				if (s.id !== targetSheetId) return s;
				const nextRowCells = { ...(s.cells[row.id] || {}) };
				if (!nextValue) {
					delete nextRowCells[groupName];
				} else {
					nextRowCells[groupName] = nextValue;
				}
				return {
					...s,
					cells: {
						...s.cells,
						[row.id]: nextRowCells,
						...(nextValue && s.cells.__no_order__?.[groupName]
							? {
									__no_order__: {
										...s.cells.__no_order__,
										[groupName]: "",
									},
								}
							: {}),
					},
				};
			}),
		);

		try {
			const res = await updateReagentCell2026(
				targetSheetId,
				row.id,
				groupName,
				nextValue,
			);
			if (
				res.success &&
				nextValue &&
				activeTargetSheet.cells.__no_order__?.[groupName]
			) {
				await updateReagentCell2026(
					targetSheetId,
					"__no_order__",
					groupName,
					"",
				);
			}
			if (!res.success) {
				toast.error(res.error || "저장에 실패했습니다.");
				await loadSheets(targetSheetId);
			} else {
				toast.success(
					!nextValue
						? `${groupName} · ${row.reagentName || row.device} 수량 초기화됨`
						: `${groupName} · ${row.reagentName || row.device}: 총 ${totalL}L 저장 완료`,
				);
				setEditingTarget(null);
			}
		} finally {
			setSavingCell(false);
		}
	};

	const handleMarkNoOrder = async (groupName: string) => {
		const activeTargetSheet = currentSheet ?? sheets[sheets.length - 1];
		if (!activeTargetSheet || savingCell) return;

		const targetSheetId = activeTargetSheet.id;
		const personRowIds = greenRowsByGroup[groupName] || [];
		const filledRowIds = personRowIds.filter((rowId) =>
			Boolean(activeTargetSheet.cells[rowId]?.[groupName]),
		);

		setSavingCell(true);
		setSheets((prev) =>
			prev.map((s) => {
				if (s.id !== targetSheetId) return s;
				const nextCells = { ...s.cells };
				for (const rowId of filledRowIds) {
					const rowMap = { ...(nextCells[rowId] || {}) };
					delete rowMap[groupName];
					nextCells[rowId] = rowMap;
				}
				nextCells.__no_order__ = {
					...(nextCells.__no_order__ || {}),
					[groupName]: "1",
				};
				return { ...s, cells: nextCells };
			}),
		);

		try {
			await Promise.all([
				...filledRowIds.map((rowId) =>
					updateReagentCell2026(targetSheetId, rowId, groupName, ""),
				),
				updateReagentCell2026(targetSheetId, "__no_order__", groupName, "1"),
			]);
			toast.success(`${groupName} · 이번 회차 주문 없음으로 저장되었습니다.`);
			setMobileGroup(null);
		} catch {
			toast.error("저장에 실패했습니다.");
			await loadSheets(targetSheetId);
		} finally {
			setSavingCell(false);
		}
	};

	const [isHoldingNoOrder, setIsHoldingNoOrder] = useState(false);
	const noOrderHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
		null,
	);

	const startHoldNoOrder = (groupName: string) => {
		if (savingCell) return;
		setIsHoldingNoOrder(true);
		noOrderHoldTimerRef.current = setTimeout(() => {
			setIsHoldingNoOrder(false);
			noOrderHoldTimerRef.current = null;
			handleMarkNoOrder(groupName);
		}, 2000);
	};

	const cancelHoldNoOrder = () => {
		if (noOrderHoldTimerRef.current) {
			clearTimeout(noOrderHoldTimerRef.current);
			noOrderHoldTimerRef.current = null;
		}
		setIsHoldingNoOrder(false);
	};

	useEffect(() => {
		return () => {
			if (noOrderHoldTimerRef.current) {
				clearTimeout(noOrderHoldTimerRef.current);
			}
		};
	}, []);

	const handleOpenCreateSheet = () => {
		setEditingSheetId(undefined);
		setSheetTitle(`${sheets.length + 1}차 시약 주문`);
		setSheetDeadline("");
		setSheetDelivery("");
		setIsSheetModalOpen(true);
	};

	const handleOpenEditSheet = () => {
		if (!currentSheet) return;
		setEditingSheetId(currentSheet.id);
		setSheetTitle(currentSheet.title);
		setSheetDeadline(
			currentSheet.deadline === "-" ? "" : currentSheet.deadline,
		);
		setSheetDelivery(
			currentSheet.deliveryDate === "-" ? "" : currentSheet.deliveryDate,
		);
		setIsSheetModalOpen(true);
	};

	const handleSaveSheetMeta = async () => {
		setSavingSheet(true);
		try {
			const res = await upsertReagentSheetMeta2026({
				id: editingSheetId,
				title: sheetTitle,
				deadline: sheetDeadline,
				deliveryDate: sheetDelivery,
			});
			if (!res.success) {
				toast.error(res.error || "회차 저장 실패");
				return;
			}
			toast.success(
				editingSheetId
					? "회차 정보가 수정되었습니다."
					: "새 회차가 추가되었습니다.",
			);
			setIsSheetModalOpen(false);
			await loadSheets(res.sheetId);
		} finally {
			setSavingSheet(false);
		}
	};

	const handleDeleteCurrentSheet = async () => {
		if (!currentSheet) return;
		if (!confirm(`"${currentSheet.title}" 회차를 삭제할까요?`)) return;
		const res = await deleteReagentSheet2026(currentSheet.id);
		if (!res.success) {
			toast.error(res.error || "삭제 실패");
			return;
		}
		toast.success("회차가 삭제되었습니다.");
		setSelectedSheetId(SUMMARY_SHEET_ID);
		await loadSheets();
	};

	const handleDownloadExcel = () => {
		downloadStyledReagentXlsx({
			isSummaryView,
			currentSheet,
			summaryCells,
			peopleList: groupNames,
			personGreenRows: greenRowsByGroup,
			specRows,
		});
		toast.success("엑셀(.xlsx) 파일이 다운로드되었습니다.");
	};

	const loading =
		(isFetchingSheets || isFetchingStations) && dbNationalStations.length === 0;

	return (
		<div className="fixed inset-0 lg:static h-[100dvh] overflow-hidden overscroll-none flex flex-col bg-[#f8fafc] dark:bg-[#09090b] text-[#0f172a] dark:text-[#f4f4f5] transition-colors">
			<header className="h-14 px-3 sm:px-4 lg:px-6 border-b border-[#d7dfe9] dark:border-[#2a2a32] bg-white/80 dark:bg-[#111115]/80 backdrop-blur-md flex items-center justify-between gap-2 shrink-0 z-20 transition-colors">
				<div className="flex items-center gap-2.5 min-w-0">
					{mobileGroup ? (
						<>
							<button
								type="button"
								onClick={handleResetMobileGroup}
								className="lg:hidden w-8 h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] hover:bg-black/5 dark:hover:bg-white/10 border border-[#d7dfe9] dark:border-[#2a2a32] flex items-center justify-center text-[#64748b] dark:text-[#a1a1aa] shrink-0 cursor-pointer"
								aria-label="측정소 선택으로 돌아가기"
							>
								<ArrowLeft size={16} />
							</button>
							<Link
								href="/dashboard"
								className="hidden lg:flex w-8 h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] hover:bg-black/5 dark:hover:bg-white/10 border border-[#d7dfe9] dark:border-[#2a2a32] items-center justify-center text-[#64748b] dark:text-[#a1a1aa] shrink-0"
								aria-label="대시보드로 돌아가기"
							>
								<ArrowLeft size={16} />
							</Link>
						</>
					) : (
						<Link
							href="/dashboard"
							className="w-8 h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] hover:bg-black/5 dark:hover:bg-white/10 border border-[#d7dfe9] dark:border-[#2a2a32] flex items-center justify-center text-[#64748b] dark:text-[#a1a1aa] shrink-0"
							aria-label="대시보드로 돌아가기"
						>
							<ArrowLeft size={16} />
						</Link>
					)}
					<div className="flex items-center gap-2 min-w-0">
						<div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 text-[#2563eb] flex items-center justify-center shrink-0">
							<FlaskConical size={15} strokeWidth={2.4} />
						</div>
						<div className="flex items-center gap-1.5 min-w-0">
							<h1 className="text-sm font-bold text-[#0f172a] dark:text-white tracking-tight break-keep truncate">
								제조시약 주문
							</h1>
							{mobileGroup && (
								<div className="lg:hidden flex items-center gap-1.5 shrink-0">
									<ChevronRight
										size={14}
										strokeWidth={2.5}
										className="text-[#94a3b8] dark:text-[#52525b]"
									/>
									<span className="text-sm font-black text-[#0f172a] dark:text-white">
										{mobileGroup}
									</span>
								</div>
							)}
						</div>
					</div>
				</div>

				<div className="flex items-center gap-1.5 shrink-0">
					<div className="flex items-center p-0.5 rounded-xl bg-[#f1f5f9] dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] text-[11px] font-bold">
						<span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#2563eb] text-[#0f172a] dark:text-white shadow-2xs">
							주문 시트
						</span>
						<Link
							href="/reagents/usage"
							className="px-2.5 py-1 rounded-lg text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-colors"
						>
							사용량·제조법
						</Link>
						<Link
							href="/reagents/matching"
							className="hidden lg:inline-block px-2.5 py-1 rounded-lg text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-colors"
						>
							매칭기준
						</Link>
					</div>
					<ThemeToggle />
					<button
						type="button"
						onClick={handleDownloadExcel}
						className="hidden lg:flex h-8 px-2.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-[#10b981] font-bold text-xs items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
						title="원본 양식 엑셀(.xlsx) 다운로드"
					>
						<Download size={14} />
						<span>엑셀 저장</span>
					</button>
					<button
						type="button"
						onClick={handleOpenCreateSheet}
						className="hidden lg:flex h-8 px-3 rounded-lg bg-[#2563eb] hover:bg-[#2563eb] text-white font-bold text-xs items-center gap-1.5 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
					>
						<Plus size={14} strokeWidth={2.5} />
						<span>새 회차 추가</span>
					</button>
				</div>
			</header>

			{/* [A] 모바일 전용 화면 (lg 미만) */}
			<div className="lg:hidden flex-1 flex flex-col min-h-0 overflow-hidden overscroll-none touch-none">
				<main
					className={`flex-1 min-h-0 px-2.5 pb-20 flex flex-col overflow-hidden overscroll-none touch-none ${
						mobileGroup ? "pt-2" : "justify-center"
					}`}
				>
					{loading ? (
						<div className="h-full flex items-center justify-center text-xs text-[#64748b] dark:text-[#a1a1aa]">
							데이터를 불러오는 중...
						</div>
					) : !mobileGroup ? (
						/* 1) 모바일 초기 진입: 측정소 선택 그리드 */
						<div className="w-full max-w-md mx-auto bg-white dark:bg-[#111115] border border-[#d7dfe9] dark:border-[#2a2a32] rounded-3xl p-4 sm:p-5 shadow-sm">
							<div className="grid grid-cols-2 gap-3">
								{groupNames.map((person) => {
									const count = (greenRowsByGroup[person] || []).length;
									const totalL = columnTotals.totals[person] || 0;
									const activeTargetSheet =
										currentSheet ?? sheets[sheets.length - 1];
									const isNoOrder =
										totalL === 0 &&
										activeTargetSheet?.cells.__no_order__?.[person] === "1";
									return (
										<button
											key={person}
											type="button"
											onClick={() => handleSelectMobileGroup(person)}
											className="min-h-[82px] py-3.5 px-3.5 rounded-2xl bg-[#f8fafc] dark:bg-[#16161c] hover:border-blue-500/60 border border-[#d7dfe9] dark:border-[#2a2a32] flex items-center justify-between gap-2 transition-all active:scale-95 cursor-pointer group"
										>
											<div className="text-left space-y-0.5 min-w-0">
												<div className="text-base font-black tracking-tight text-[#0f172a] dark:text-white truncate">
													{person}
												</div>
												<div className="text-xs text-[#64748b] dark:text-[#a1a1aa]">
													시약{" "}
													<span className="tabular-nums font-semibold">
														{count}
													</span>
													종
												</div>
											</div>
											<div className="flex items-center gap-1 shrink-0">
												<span
													className={`px-2 py-1 rounded-xl font-black tabular-nums border ${
														totalL > 0
															? "text-sm bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30"
															: isNoOrder
																? "text-[11px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
																: "text-sm bg-black/5 dark:bg-white/5 text-[#64748b] dark:text-[#64748b] border-transparent"
													}`}
												>
													{totalL > 0
														? `${totalL}L`
														: isNoOrder
															? "주문없음"
															: "0L"}
												</span>
												<ChevronRight
													size={15}
													strokeWidth={2.5}
													className="text-[#94a3b8] dark:text-[#52525b] group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors"
												/>
											</div>
										</button>
									);
								})}
							</div>
						</div>
					) : (
						/* 2) 측정소 선택 후: (제조사 + 측정항목) 트레이 + 상하 2단 키캡 타일 */
						<div className="w-full max-w-[360px] mx-auto my-auto space-y-3 pb-2 overflow-y-auto">
							{mobileGroupedBlocks.map((block) => {
								const activeTargetSheet =
									currentSheet ?? sheets[sheets.length - 1];
								const isMergedRow = block.length > 1;
								const blockKey = block.map((g) => g.key).join("_");

								return (
									<div
										key={blockKey}
										className={
											isMergedRow ? "grid grid-cols-3 gap-2" : "w-full"
										}
									>
										{block.map((group) => {
											const colSpanClass = isMergedRow
												? group.rows.length === 1
													? "col-span-1"
													: "col-span-2"
												: "";

											const innerGridClass = isMergedRow
												? group.rows.length === 1
													? "grid grid-cols-1 gap-2"
													: "grid grid-cols-2 gap-2"
												: "grid grid-cols-3 gap-2";

											const catHeaderBgClass =
												group.category === "TOC"
													? "bg-blue-500/10 border-b border-blue-500/15"
													: group.category === "TP"
														? "bg-emerald-500/10 border-b border-emerald-500/15"
														: group.category === "TN"
															? "bg-amber-500/10 border-b border-amber-500/15"
															: "bg-slate-500/10 border-b border-slate-500/15";

											const catBadgeClass =
												group.category === "TOC"
													? "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/25"
													: group.category === "TP"
														? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
														: group.category === "TN"
															? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25"
															: "bg-slate-500/15 text-[#64748b] dark:text-[#a1a1aa] border-slate-500/25";

											return (
												<section
													key={group.key}
													className={`rounded-2xl overflow-hidden bg-[#f1f5f9]/90 dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] min-w-0 ${colSpanClass}`}
												>
													<div
														className={`px-2.5 py-1 flex items-center gap-1.5 ${catHeaderBgClass}`}
													>
														<span className="text-xs font-black tracking-tight text-[#0f172a] dark:text-white truncate">
															{group.companyLabel || group.category}
														</span>
														{group.companyLabel && (
															<span
																className={`text-[10px] font-black px-1.5 py-0.5 rounded-md border leading-none shrink-0 ${catBadgeClass}`}
															>
																{group.category}
															</span>
														)}
													</div>

													<div className={`p-2 ${innerGridClass}`}>
														{group.rows.map((row) => {
															const rawVal =
																activeTargetSheet?.cells[row.id]?.[
																	mobileGroup
																] || "";
															const parsed = parseCellExpression(
																rawVal,
																row.defaultVolume,
															);
															const { mainName } = getMobileReagentLabel(row);
															const totalBottles = Object.values(
																parsed.buckets,
															).reduce((acc, c) => acc + c, 0);
															const showBreakdown =
																parsed.total > 0 && totalBottles > 1;

															return (
																<button
																	key={row.id}
																	type="button"
																	onClick={() =>
																		handleOpenCellModal(row, mobileGroup)
																	}
																	className={`min-h-[72px] rounded-xl bg-white dark:bg-[#111115] border shadow-2xs min-w-0 w-full px-1.5 py-2 flex flex-col items-center justify-center gap-1 text-center transition-all active:scale-95 cursor-pointer ${
																		parsed.total > 0
																			? "border-blue-500/40 dark:border-blue-500/40"
																			: "border-[#d7dfe9]/80 dark:border-[#2a2a32]"
																	}`}
																>
																	<span className="text-xs font-bold text-[#0f172a] dark:text-white tracking-tight truncate w-full">
																		{mainName}
																	</span>

																	<div className="flex flex-col items-center justify-center gap-0.5 min-w-0 w-full">
																		<span
																			className={`tabular-nums leading-none shrink-0 ${
																				parsed.total > 0
																					? "text-base font-black text-blue-600 dark:text-blue-400"
																					: "text-sm font-bold text-[#64748b] dark:text-[#64748b]"
																			}`}
																		>
																			{parsed.total}L
																		</span>
																		{showBreakdown && (
																			<span className="text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/5 text-[#64748b] dark:text-[#a1a1aa] leading-none truncate max-w-full">
																				{parsed.breakdownText
																					.replace(/\s*×\s*/g, "×")
																					.replace(/개/g, "")}
																			</span>
																		)}
																	</div>
																</button>
															);
														})}
													</div>
												</section>
											);
										})}
									</div>
								);
							})}

							{/* 이번 회차 주문 없음 (2초 꾹 누르기) */}
							<button
								type="button"
								disabled={savingCell}
								onPointerDown={() => startHoldNoOrder(mobileGroup)}
								onPointerUp={cancelHoldNoOrder}
								onPointerLeave={cancelHoldNoOrder}
								onPointerCancel={cancelHoldNoOrder}
								onContextMenu={(e) => e.preventDefault()}
								className="relative overflow-hidden w-full py-2.5 rounded-2xl bg-[#f1f5f9] dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] text-xs font-bold text-[#64748b] dark:text-[#a1a1aa] transition-colors disabled:opacity-50 cursor-pointer select-none touch-none"
							>
								<span
									className={`absolute inset-y-0 left-0 bg-rose-500/20 dark:bg-rose-500/30 pointer-events-none ${
										isHoldingNoOrder
											? "w-full transition-[width] duration-[2000ms] ease-linear"
											: "w-0 transition-[width] duration-150 ease-out"
									}`}
								/>
								<span
									className={`relative z-10 ${
										isHoldingNoOrder ? "text-rose-600 dark:text-rose-400" : ""
									}`}
								>
									{isHoldingNoOrder
										? "계속 누르고 있으세요..."
										: "이번 회차 주문 없음 (2초 꾹 누르기)"}
								</span>
							</button>
						</div>
					)}
				</main>

				{/* 모바일 하단바 및 전역 모달 (회차 선택) */}
				<MobileReagentBottomBar
					currentSheet={currentSheet}
					sheets={sheets}
					onSelectSheetId={setSelectedSheetId}
					peopleList={groupNames}
					personGreenRows={greenRowsByGroup}
				/>
			</div>

			{/* [B] 데스크톱 전용 워크스페이스 (lg 이상) */}
			<DesktopReagentWorkspace
				loading={loading}
				sheets={sheets}
				selectedSheetId={selectedSheetId}
				setSelectedSheetId={setSelectedSheetId}
				isSummaryView={isSummaryView}
				currentSheet={currentSheet}
				summaryCells={summaryCells}
				columnTotals={columnTotals}
				onOpenEditSheetModal={handleOpenEditSheet}
				onDeleteCurrentSheet={handleDeleteCurrentSheet}
				onOpenCellModal={handleOpenCellModal}
				onOpenRecipeModal={setRecipeRow}
				peopleList={groupNames}
				personGreenRows={greenRowsByGroup}
				specRows={specRows}
			/>

			{/* 1. 시약 용량 × 개수 입력 모달 */}
			<ReagentAmountModal
				editingTarget={editingTarget}
				onClose={() => setEditingTarget(null)}
				onSave={handleSaveCell}
				savingCell={savingCell}
				onOpenRecipe={setRecipeRow}
			/>

			{/* 시약 조제법 상세 모달 */}
			<ReagentRecipeDetailModal
				row={recipeRow}
				onClose={() => setRecipeRow(null)}
			/>

			{/* 2. 새 회차 추가 / 마감일 수정 모달 */}
			<ReagentSheetMetaModal
				isOpen={isSheetModalOpen}
				onClose={() => setIsSheetModalOpen(false)}
				editingSheetId={editingSheetId}
				sheetTitle={sheetTitle}
				setSheetTitle={setSheetTitle}
				sheetDeadline={sheetDeadline}
				setSheetDeadline={setSheetDeadline}
				sheetDelivery={sheetDelivery}
				setSheetDelivery={setSheetDelivery}
				onSave={handleSaveSheetMeta}
				savingSheet={savingSheet}
			/>
		</div>
	);
}
