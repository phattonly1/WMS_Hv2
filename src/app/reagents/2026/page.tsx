"use client";

import {
	ArrowLeft,
	BookOpen,
	ChevronRight,
	Download,
	FlaskConical,
	Plus,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
	deleteReagentSheet2026,
	type ReagentOrderSheet2026,
	updateReagentCell2026,
	upsertReagentSheetMeta2026,
} from "@/actions/reagents2026";
import { NATIONAL_STATION_ORDER_NAMES } from "@/app/map/stations/stationOrder";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import {
	computeGroupGreenRows,
	REAGENT_ORDER_SPECS_2026,
	type StationGroupConfig,
} from "@/lib/reagentCatalog";
import { useReagentSheets2026, useStations } from "@/utils/supabase/hooks";
import DesktopReagentWorkspace from "../components/DesktopReagentWorkspace";
import MobileReagentBottomBar from "../components/MobileReagentBottomBar";
import ReagentAmountModal from "../components/ReagentAmountModal";
import ReagentRecipeDetailModal from "../components/ReagentRecipeDetailModal";
import ReagentSheetMetaModal from "../components/ReagentSheetMetaModal";
import {
	parseCellExpression,
	type ReagentRowSpec,
	SUMMARY_SHEET_ID,
} from "../constants";
import { downloadStyledReagentXlsx } from "../utils/exportReagentXlsx";

/**
 * 2026년 담당 측정소 그룹 편성 (하드코딩)
 * - 비어 있으면([]) DB 국가측정소 전체를 1:1 개별 열로 자동 표시
 * - 담당 확정 시 예: { name: "구가", stationNames: ["구리", "가평"] }
 */
const HARDCODED_STATION_GROUPS_2026: {
	name: string;
	stationNames: string[];
}[] = [];

export default function Reagents2026Page() {
	const {
		sheets: fetchedSheets,
		isLoading: isFetchingSheets,
		refresh: refreshSheets,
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
		if (fetchedSheets) setSheets(fetchedSheets);
	}, [fetchedSheets]);

	useEffect(() => {
		if (sheets.length > 0 && selectedSheetId === SUMMARY_SHEET_ID) {
			const latest = sheets[sheets.length - 1];
			if (latest) setSelectedSheetId(latest.id);
		}
	}, [sheets, selectedSheetId]);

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
		if (HARDCODED_STATION_GROUPS_2026.length > 0) {
			return HARDCODED_STATION_GROUPS_2026.map((g, idx) => ({
				year: 2026,
				name: g.name,
				stationNames: g.stationNames,
				sortOrder: idx,
			}));
		}
		return dbNationalStations.map((st, idx) => ({
			year: 2026,
			name: st.name,
			stationNames: [st.name],
			sortOrder: idx,
		}));
	}, [dbNationalStations]);

	const groupNames = useMemo(
		() => activeGroups.map((g) => g.name),
		[activeGroups],
	);

	const greenRowsByGroup = useMemo(
		() => computeGroupGreenRows(activeGroups, dbNationalStations),
		[activeGroups, dbNationalStations],
	);

	const specRows: ReagentRowSpec[] = useMemo(() => {
		const used = new Set<string>(["etc-std-toc", "etc-std-tn", "etc-std-tp"]);
		for (const ids of Object.values(greenRowsByGroup)) {
			for (const id of ids) used.add(id);
		}
		return REAGENT_ORDER_SPECS_2026.filter((r) => used.has(r.id));
	}, [greenRowsByGroup]);

	const isSummaryView = selectedSheetId === SUMMARY_SHEET_ID;
	const currentSheet = useMemo(
		() =>
			isSummaryView
				? null
				: (sheets.find((s) => s.id === selectedSheetId) ?? null),
		[sheets, selectedSheetId, isSummaryView],
	);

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
					rowAcc[g] = Number(((rowAcc[g] || 0) + total).toFixed(2));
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

	const handleSaveCell = async (
		row: ReagentRowSpec,
		groupName: string,
		nextValue: string,
	) => {
		if (!currentSheet) return;
		setSavingCell(true);
		try {
			const res = await updateReagentCell2026(
				currentSheet.id,
				row.id,
				groupName,
				nextValue,
			);
			if (!res.success) {
				toast.error(res.error || "저장에 실패했습니다.");
				return;
			}
			await refreshSheets();
			setEditingTarget(null);
		} finally {
			setSavingCell(false);
		}
	};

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
		setSheetDeadline(currentSheet.deadline === "-" ? "" : currentSheet.deadline);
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
			const updated = await refreshSheets();
			if (res.sheetId) setSelectedSheetId(res.sheetId);
			else if (updated && updated.length > 0) {
				const last = updated[updated.length - 1];
				if (last) setSelectedSheetId(last.id);
			}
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
		await refreshSheets();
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
								onClick={() => setMobileGroup(null)}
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
						<Link
							href="/reagents"
							className="px-2.5 py-1 rounded-lg text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-colors"
						>
							25년
						</Link>
						<span className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#2563eb] text-[#0f172a] dark:text-white shadow-2xs">
							26년
						</span>
						<Link
							href="/reagents/recipes"
							className="px-2.5 py-1 rounded-lg text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-colors"
						>
							한글복사
						</Link>
					</div>
					<ThemeToggle />
					<button
						type="button"
						onClick={() =>
							downloadStyledReagentXlsx({
								isSummaryView,
								currentSheet,
								summaryCells,
								peopleList: groupNames,
								personGreenRows: greenRowsByGroup,
								specRows,
							})
						}
						className="hidden lg:flex h-8 px-2.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-[#10b981] font-bold text-xs items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
						title="원본 양식 엑셀(.xlsx) 다운로드"
					>
						<Download size={14} />
						<span>엑셀 저장</span>
					</button>
					<button
						type="button"
						onClick={handleOpenCreateSheet}
						className="hidden lg:flex h-8 px-3 rounded-lg bg-[#2563eb] text-white font-bold text-xs items-center gap-1.5 transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
					>
						<Plus size={14} strokeWidth={2.5} />
						<span>새 회차 추가</span>
					</button>
				</div>
			</header>

			{/* 데스크톱: 25년과 동일한 워크스페이스 컴포넌트 재사용 */}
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
				onOpenCellModal={(row, person) =>
					setEditingTarget({
						row,
						person,
						rawVal: currentSheet?.cells[row.id]?.[person] || "",
					})
				}
				onOpenRecipeModal={setRecipeRow}
				peopleList={groupNames}
				personGreenRows={greenRowsByGroup}
				specRows={specRows}
			/>

			{/* 모바일 뷰 */}
			<div className="lg:hidden flex-1 overflow-y-auto p-3 space-y-2 pb-20">
				{!mobileGroup ? (
					<div className="grid grid-cols-3 gap-2">
						{activeGroups.map((g) => (
							<button
								key={g.name}
								type="button"
								onClick={() => setMobileGroup(g.name)}
								className="p-3 rounded-2xl bg-white dark:bg-[#111115] border border-[#d7dfe9] dark:border-[#2a2a32] text-center active:scale-95 transition-all"
							>
								<div className="text-xs font-black truncate">{g.name}</div>
								<div className="text-[10px] text-[#64748b] dark:text-[#a1a1aa] mt-0.5">
									{(greenRowsByGroup[g.name] || []).length}종
								</div>
							</button>
						))}
					</div>
				) : (
					specRows
						.filter((r) => greenRowsByGroup[mobileGroup]?.includes(r.id))
						.map((row) => {
							const rawVal = currentSheet?.cells[row.id]?.[mobileGroup] || "";
							return (
								<div
									key={row.id}
									className="w-full p-2.5 rounded-xl bg-white dark:bg-[#111115] border border-[#d7dfe9] dark:border-[#2a2a32] flex items-center justify-between gap-2"
								>
									<button
										type="button"
										disabled={isSummaryView || !currentSheet}
										onClick={() =>
											setEditingTarget({ row, person: mobileGroup, rawVal })
										}
										className="flex-1 min-w-0 flex items-center justify-between text-left cursor-pointer"
									>
										<div className="min-w-0">
											<div className="text-[10px] font-bold text-[#2563eb]">
												{row.category} · {row.company || row.device}
											</div>
											<div className="text-xs font-black truncate">
												{row.reagentName || row.device}
											</div>
										</div>
										<span className="text-xs font-black tabular-nums shrink-0 ml-2">
											{isSummaryView
												? `${summaryCells[row.id]?.[mobileGroup] || 0}L`
												: rawVal || "입력"}
										</span>
									</button>
									<button
										type="button"
										onClick={() => setRecipeRow(row)}
										className="w-8 h-8 rounded-lg bg-[#f1f5f9] dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] flex items-center justify-center text-[#64748b] dark:text-[#a1a1aa] hover:text-[#2563eb] shrink-0 cursor-pointer"
										title="조제법 보기"
										aria-label="조제법 보기"
									>
										<BookOpen size={14} />
									</button>
								</div>
							);
						})
				)}
				<MobileReagentBottomBar
					currentSheet={currentSheet}
					sheets={sheets}
					onSelectSheetId={setSelectedSheetId}
					peopleList={groupNames}
					personGreenRows={greenRowsByGroup}
				/>
			</div>

			<ReagentAmountModal
				editingTarget={editingTarget}
				onClose={() => setEditingTarget(null)}
				onSave={handleSaveCell}
				savingCell={savingCell}
			/>

			<ReagentRecipeDetailModal
				row={recipeRow}
				onClose={() => setRecipeRow(null)}
			/>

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
