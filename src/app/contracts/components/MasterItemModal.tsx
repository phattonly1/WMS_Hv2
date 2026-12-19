"use client";

import { Save, Trash2, X } from "lucide-react";
import { useState } from "react";
import { type ConsumableItem, MANUFACTURERS, PART_GROUPS } from "../types";

interface MasterItemModalProps {
	item: ConsumableItem | null; // null이면 신규 추가
	defaultManufacturer?: string;
	saving: boolean;
	onClose: () => void;
	onSave: (
		draft: Omit<ConsumableItem, "id">,
		existingId: number | null,
	) => void;
	onDelete?: (id: number) => void;
}

const MFG_OPTIONS = MANUFACTURERS.filter((m) => m !== "전체");
const GROUP_OPTIONS = PART_GROUPS.filter((g) => g !== "전체");

function parseOptNum(raw: string): number | null {
	const cleaned = raw.replace(/[^0-9]/g, "");
	if (!cleaned) return null;
	const n = Number.parseInt(cleaned, 10);
	return Number.isFinite(n) ? n : null;
}

export default function MasterItemModal({
	item,
	defaultManufacturer,
	saving,
	onClose,
	onSave,
	onDelete,
}: MasterItemModalProps) {
	const [manufacturer, setManufacturer] = useState(
		item?.manufacturer ||
			(defaultManufacturer && defaultManufacturer !== "전체"
				? defaultManufacturer
				: MFG_OPTIONS[0]),
	);
	const [partGroup, setPartGroup] = useState(
		item?.partGroup || GROUP_OPTIONS[0],
	);
	const [category, setCategory] = useState(item?.category || "");
	const [model, setModel] = useState(item?.model || "");
	const [partNumber, setPartNumber] = useState(item?.partNumber || "");
	const [name, setName] = useState(item?.name || "");
	const [spec, setSpec] = useState(item?.spec || "");
	const [unit, setUnit] = useState(item?.unit || "ea");
	const [baseQty, setBaseQty] = useState(item?.baseQty || "1");
	const [cycle, setCycle] = useState(item?.cycle || "");
	const [price25, setPrice25] = useState(
		item?.price25 !== null && item?.price25 !== undefined
			? String(item.price25)
			: "",
	);
	const [price26, setPrice26] = useState(
		item?.price26 !== null && item?.price26 !== undefined
			? String(item.price26)
			: "",
	);

	const handleSubmit = (e: React.FormEvent) => {
		e.preventDefault();
		if (!name.trim()) return;
		onSave(
			{
				manufacturer: manufacturer || "YSI",
				partGroup: partGroup || "일반소모품",
				category: category.trim(),
				model: model.trim(),
				partNumber: partNumber.trim(),
				name: name.trim(),
				spec: spec.trim(),
				unit: unit.trim() || "ea",
				baseQty: baseQty.trim() || "1",
				cycle: cycle.trim(),
				price25: parseOptNum(price25),
				price26: parseOptNum(price26),
				bidPrice: item?.bidPrice ?? null,
				note: "",
			},
			item?.id ?? null,
		);
	};

	const inputClass =
		"h-9 w-full rounded-lg border border-[#e2e8f0] dark:border-[#27272a] bg-[#f8fafc] dark:bg-[#09090b] px-2.5 text-xs text-[#0f172a] dark:text-white focus:border-[#2563eb] focus:outline-none";
	const labelClass =
		"block text-[11px] font-bold text-[#475569] dark:text-[#a1a1aa] mb-1";

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
			<div className="w-full max-w-xl rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] shadow-xl overflow-hidden">
				{/* 헤더 */}
				<div className="flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#222228] px-5 py-3.5">
					<div>
						<h2 className="text-sm font-extrabold text-[#0f172a] dark:text-white">
							{item ? "단가 마스터 품목 수정" : "단가 마스터 신규 품목 추가"}
						</h2>
						<p className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
							저장 시 Supabase 비공개 버킷(price_master)에 즉시 반영됩니다.
						</p>
					</div>
					<button
						type="button"
						onClick={onClose}
						className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#16161c] hover:text-[#0f172a] dark:hover:text-white"
						aria-label="닫기"
					>
						<X size={16} />
					</button>
				</div>

				{/* 폼 */}
				<form onSubmit={handleSubmit} className="p-5 space-y-3.5">
					<div className="grid grid-cols-3 gap-3">
						<div>
							<label htmlFor="m-mfg" className={labelClass}>
								제조사
							</label>
							<select
								id="m-mfg"
								value={manufacturer}
								onChange={(e) => setManufacturer(e.target.value)}
								className={inputClass}
							>
								{MFG_OPTIONS.map((m) => (
									<option key={m} value={m}>
										{m}
									</option>
								))}
							</select>
						</div>
						<div>
							<label htmlFor="m-group" className={labelClass}>
								품목구분
							</label>
							<select
								id="m-group"
								value={partGroup}
								onChange={(e) => setPartGroup(e.target.value)}
								className={inputClass}
							>
								{GROUP_OPTIONS.map((g) => (
									<option key={g} value={g}>
										{g}
									</option>
								))}
							</select>
						</div>
						<div>
							<label htmlFor="m-pn" className={labelClass}>
								부품코드 (P/N)
							</label>
							<input
								id="m-pn"
								type="text"
								value={partNumber}
								onChange={(e) => setPartNumber(e.target.value)}
								placeholder="예: 599827"
								className={`${inputClass} tabular-nums`}
							/>
						</div>
					</div>

					<div className="grid grid-cols-2 gap-3">
						<div>
							<label htmlFor="m-model" className={labelClass}>
								적용장비 (모델)
							</label>
							<input
								id="m-model"
								type="text"
								value={model}
								onChange={(e) => setModel(e.target.value)}
								placeholder="예: EXO2"
								className={inputClass}
							/>
						</div>
						<div>
							<label htmlFor="m-cat" className={labelClass}>
								측정항목
							</label>
							<input
								id="m-cat"
								type="text"
								value={category}
								onChange={(e) => setCategory(e.target.value)}
								placeholder="예: 일반항목"
								className={inputClass}
							/>
						</div>
					</div>

					<div>
						<label htmlFor="m-name" className={labelClass}>
							품명 <span className="text-[#ef4444]">*</span>
						</label>
						<input
							id="m-name"
							type="text"
							required
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder="품명을 입력하세요"
							className={inputClass}
						/>
					</div>

					<div>
						<label htmlFor="m-spec" className={labelClass}>
							상세규격
						</label>
						<textarea
							id="m-spec"
							rows={2}
							value={spec}
							onChange={(e) => setSpec(e.target.value)}
							placeholder="측정범위, 정확도, 용량 등"
							className="w-full rounded-lg border border-[#e2e8f0] dark:border-[#27272a] bg-[#f8fafc] dark:bg-[#09090b] px-2.5 py-2 text-xs text-[#0f172a] dark:text-white focus:border-[#2563eb] focus:outline-none resize-none"
						/>
					</div>

					<div className="grid grid-cols-5 gap-2.5">
						<div>
							<label htmlFor="m-unit" className={labelClass}>
								단위
							</label>
							<input
								id="m-unit"
								type="text"
								value={unit}
								onChange={(e) => setUnit(e.target.value)}
								className={`${inputClass} text-center`}
							/>
						</div>
						<div>
							<label htmlFor="m-qty" className={labelClass}>
								기준수량
							</label>
							<input
								id="m-qty"
								type="text"
								value={baseQty}
								onChange={(e) => setBaseQty(e.target.value)}
								className={`${inputClass} text-center tabular-nums`}
							/>
						</div>
						<div>
							<label htmlFor="m-cycle" className={labelClass}>
								내구연한
							</label>
							<input
								id="m-cycle"
								type="text"
								value={cycle}
								onChange={(e) => setCycle(e.target.value)}
								placeholder="예: 1년"
								className={`${inputClass} text-center`}
							/>
						</div>
						<div>
							<label htmlFor="m-p25" className={labelClass}>
								25년 단가
							</label>
							<input
								id="m-p25"
								type="text"
								inputMode="numeric"
								value={price25}
								onChange={(e) =>
									setPrice25(e.target.value.replace(/[^0-9]/g, ""))
								}
								placeholder="-"
								className={`${inputClass} text-right tabular-nums`}
							/>
						</div>
						<div>
							<label htmlFor="m-p26" className={labelClass}>
								26년 단가
							</label>
							<input
								id="m-p26"
								type="text"
								inputMode="numeric"
								value={price26}
								onChange={(e) =>
									setPrice26(e.target.value.replace(/[^0-9]/g, ""))
								}
								placeholder="-"
								className={`${inputClass} text-right tabular-nums`}
							/>
						</div>
					</div>

					{/* 푸터 버튼 */}
					<div className="flex items-center justify-between pt-2 border-t border-[#e2e8f0] dark:border-[#222228]">
						<div>
							{item && onDelete && (
								<button
									type="button"
									disabled={saving}
									onClick={() => {
										if (window.confirm(`"${item.name}" 품목을 삭제할까요?`)) {
											onDelete(item.id);
										}
									}}
									className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#ef4444]/30 px-3 text-xs font-bold text-[#dc2626] dark:text-[#f87171] hover:bg-[#ef4444]/10 disabled:opacity-50"
								>
									<Trash2 size={13} />
									삭제
								</button>
							)}
						</div>
						<div className="flex items-center gap-2">
							<button
								type="button"
								onClick={onClose}
								className="inline-flex h-9 items-center rounded-lg border border-[#e2e8f0] dark:border-[#222228] px-3.5 text-xs font-bold text-[#475569] dark:text-[#a1a1aa]"
							>
								취소
							</button>
							<button
								type="submit"
								disabled={saving || !name.trim()}
								className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] px-4 text-xs font-bold text-white disabled:opacity-50"
							>
								<Save size={13} />
								{saving ? "저장 중..." : "마스터 저장"}
							</button>
						</div>
					</div>
				</form>
			</div>
		</div>
	);
}
