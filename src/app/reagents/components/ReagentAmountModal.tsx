"use client";

import { BookOpen, FlaskConical, Plus, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import {
	parseCellExpression,
	type ReagentRowSpec,
	serializeBuckets,
	VOLUME_OPTIONS,
} from "../constants";

interface ReagentAmountRowLike {
	id: string;
	category: string;
	device: string;
	company: string;
	reagentName: string;
	defaultVolume: number;
	manualAvg?: string;
}

interface ReagentAmountModalProps<
	TRow extends ReagentAmountRowLike = ReagentRowSpec,
	TPerson extends string = string,
> {
	editingTarget: {
		row: TRow;
		person: TPerson;
		rawVal: string;
	} | null;
	onClose: () => void;
	onSave: (
		row: TRow,
		person: TPerson,
		nextValue: string,
		totalL: number,
	) => Promise<void>;
	savingCell: boolean;
	onOpenRecipe?: (row: TRow) => void;
}

export default function ReagentAmountModal<
	TRow extends ReagentAmountRowLike = ReagentRowSpec,
	TPerson extends string = string,
>({
	editingTarget,
	onClose,
	onSave,
	savingCell,
	onOpenRecipe,
}: ReagentAmountModalProps<TRow, TPerson>) {
	const [editBuckets, setEditBuckets] = useState<Record<number, number>>({
		1: 0,
		2: 0,
		5: 0,
		10: 0,
	});
	const [inputMode, setInputMode] = useState<"buckets" | "single">("buckets");
	const [editSingleTotal, setEditSingleTotal] = useState<number>(0);

	useEffect(() => {
		if (!editingTarget) return;
		const { row, rawVal } = editingTarget;
		const parsed = parseCellExpression(rawVal, row.defaultVolume);
		setEditBuckets({
			1: parsed.buckets[1] || 0,
			2: parsed.buckets[2] || 0,
			5: parsed.buckets[5] || 0,
			10: parsed.buckets[10] || 0,
		});
		setEditSingleTotal(parsed.total);
		setInputMode(row.id.startsWith("etc-std-") ? "single" : "buckets");
	}, [editingTarget]);

	const handleAddBucket = (vol: number) => {
		setEditBuckets((prev) => ({
			...prev,
			[vol]: (prev[vol] || 0) + 1,
		}));
	};

	const handleResetBuckets = () => {
		setEditBuckets({ 1: 0, 2: 0, 5: 0, 10: 0 });
		setEditSingleTotal(0);
	};

	const modalPreview = useMemo(() => {
		if (inputMode === "single") {
			const total = Number(editSingleTotal.toFixed(2));
			return {
				total,
				breakdownText: total > 0 ? `${total}` : "",
				serialized: total > 0 ? String(total) : "",
			};
		}
		const serialized = serializeBuckets(editBuckets);
		const parsed = parseCellExpression(
			serialized,
			editingTarget?.row.defaultVolume ?? 5,
		);
		return {
			total: parsed.total,
			breakdownText: parsed.breakdownText,
			serialized,
		};
	}, [editBuckets, editSingleTotal, editingTarget, inputMode]);

	return (
		<Modal
			isOpen={Boolean(editingTarget)}
			onClose={onClose}
			title={
				editingTarget
					? `${editingTarget.person} · ${editingTarget.row.reagentName || editingTarget.row.device}`
					: "시약 수량 입력"
			}
			subtitle={
				editingTarget
					? `${editingTarget.row.category} · ${editingTarget.row.device}${editingTarget.row.company ? ` (${editingTarget.row.company})` : ""}`
					: ""
			}
			icon={FlaskConical}
		>
			{editingTarget && (
				<div className="space-y-3">
					{editingTarget.row.manualAvg && (
						<div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between gap-2 text-xs">
							<span className="font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
								기기당 월 예상 사용량
							</span>
							<span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 text-right">
								{editingTarget.row.manualAvg.includes(":")
									? `${editingTarget.row.manualAvg} (L/월)`
									: `${editingTarget.row.manualAvg} L/월`}
							</span>
						</div>
					)}
					{inputMode === "buckets" ? (
						<>
							{/* 상단: 1L, 2L, 5L, 10L 카드 4개 1행 가로 배치 (예시 1: 수직 2행 중심형) */}
							<div className="grid grid-cols-4 gap-2">
								{VOLUME_OPTIONS.map((vol) => {
									const count = editBuckets[vol] || 0;
									const isActive = count > 0;
									return (
										<button
											key={vol}
											type="button"
											onClick={() => handleAddBucket(vol)}
											className={`h-[72px] px-2 py-2.5 rounded-2xl border transition-all flex flex-col items-center justify-center gap-1.5 cursor-pointer active:scale-95 ${
												isActive
													? "bg-blue-500/10 border-blue-500/30 shadow-2xs"
													: "bg-[#f8fafc] dark:bg-[#16161c] border-[#d7dfe9] dark:border-[#2a2a32] hover:bg-black/5 dark:hover:bg-white/5"
											}`}
										>
											<span
												className={`text-base tabular-nums font-bold leading-none ${
													isActive
														? "text-[#2563eb] dark:text-[#2563eb]"
														: "text-[#0f172a] dark:text-white"
												}`}
											>
												{vol}L
											</span>

											<span
												className={`px-2.5 py-0.5 rounded-lg tabular-nums text-[11px] font-bold leading-tight transition-colors ${
													isActive
														? "bg-[#2563eb] text-white shadow-2xs"
														: "bg-black/5 dark:bg-white/5 text-[#64748b] dark:text-[#64748b]"
												}`}
											>
												{count}개
											</span>
										</button>
									);
								})}
							</div>

							{/* 하단 1: 입력 구성 내용 (예시 C: 1줄 칩/뱃지형 압축) */}
							<div className="h-11 px-3.5 rounded-2xl bg-[#f8fafc] dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] flex items-center justify-between text-xs font-bold">
								<div className="flex items-center gap-2 min-w-0">
									<span className="px-2 py-0.5 rounded-lg bg-blue-500/15 text-[#2563eb] dark:text-[#2563eb] tabular-nums text-xs shrink-0">
										총 {modalPreview.total}L
									</span>
									<span className="text-[#64748b] dark:text-[#a1a1aa] shrink-0">
										·
									</span>
									<span className="truncate text-[#0f172a] dark:text-white">
										{modalPreview.total > 0 ? (
											<span className="tabular-nums text-xs">
												{modalPreview.breakdownText}
											</span>
										) : (
											<span className="text-[#64748b] dark:text-[#64748b] font-normal">
												카드를 눌러 추가
											</span>
										)}
									</span>
								</div>
							</div>
						</>
					) : (
						<div className="p-3 rounded-2xl bg-[#f8fafc] dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] space-y-2.5">
							<div className="flex items-center justify-between">
								<span className="text-xs font-bold text-[#0f172a] dark:text-white">
									단일 수량 입력 (표준용액 등)
								</span>
								<span className="text-xs text-[#64748b] dark:text-[#a1a1aa]">
									숫자만 표기
								</span>
							</div>
							<div className="flex items-center gap-2">
								<input
									type="number"
									inputMode="decimal"
									min={0}
									value={editSingleTotal}
									onFocus={(e) => e.target.select()}
									onChange={(e) =>
										setEditSingleTotal(Math.max(0, Number(e.target.value)))
									}
									className="flex-1 h-11 rounded-xl bg-white dark:bg-[#111115] border border-[#d7dfe9] dark:border-[#2a2a32] text-center tabular-nums text-xs font-bold text-[#0f172a] dark:text-white outline-none focus:border-[#2563eb]"
								/>
								<button
									type="button"
									onClick={() => setEditSingleTotal((prev) => prev + 1)}
									className="h-11 px-4 rounded-xl bg-[#2563eb] text-white flex items-center justify-center gap-1 font-bold text-xs cursor-pointer shrink-0"
								>
									<Plus size={16} />
									<span>추가</span>
								</button>
							</div>
							<div className="grid grid-cols-5 gap-1.5">
								{[5, 10, 15, 17, 23].map((n) => (
									<button
										key={n}
										type="button"
										onClick={() => setEditSingleTotal(n)}
										className="h-9 rounded-xl bg-white dark:bg-[#111115] border border-[#d7dfe9] dark:border-[#2a2a32] tabular-nums text-xs font-bold text-[#64748b] dark:text-[#a1a1aa] hover:text-[#2563eb] cursor-pointer"
									>
										{n}
									</button>
								))}
							</div>
						</div>
					)}

					{/* 조제법 보기 보조 버튼 */}
					{onOpenRecipe && (
						<button
							type="button"
							onClick={() => onOpenRecipe(editingTarget.row)}
							className="w-full h-10 px-3.5 rounded-xl bg-[#f8fafc] dark:bg-[#16161c] hover:bg-black/5 dark:hover:bg-white/5 border border-[#d7dfe9] dark:border-[#2a2a32] text-[#475569] dark:text-[#a1a1aa] hover:text-[#2563eb] dark:hover:text-blue-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
						>
							<BookOpen size={14} />
							<span>조제법 보기</span>
						</button>
					)}

					{/* 하단 2: 초기화 버튼 + 저장 (1:1 비율) */}
					<div className="flex items-center gap-2 pt-1">
						<button
							type="button"
							onClick={handleResetBuckets}
							disabled={modalPreview.total === 0}
							className="flex-1 h-11 px-4 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-30 border border-rose-500/20 text-rose-600 dark:text-[#f43f5e] font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
						>
							<RotateCcw size={14} />
							<span>초기화</span>
						</button>
						<button
							type="button"
							onClick={() =>
								onSave(
									editingTarget.row,
									editingTarget.person,
									modalPreview.serialized,
									modalPreview.total,
								)
							}
							disabled={savingCell}
							className="flex-1 h-11 rounded-xl bg-[#2563eb] hover:bg-[#2563eb] text-white font-bold text-xs transition-all shadow-sm cursor-pointer disabled:opacity-50 flex items-center justify-center"
						>
							{savingCell ? "저장 중..." : "저장하기"}
						</button>
					</div>
				</div>
			)}
		</Modal>
	);
}
