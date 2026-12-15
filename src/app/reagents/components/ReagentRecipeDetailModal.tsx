"use client";

import { BookOpen, Check, Copy } from "lucide-react";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import type { ReagentRowSpec } from "../constants";
import { MANUAL_RECIPES, RAW_REAGENTS } from "../reagentManual";

interface ReagentRecipeDetailModalProps {
	row: ReagentRowSpec | null;
	onClose: () => void;
}

export default function ReagentRecipeDetailModal({
	row,
	onClose,
}: ReagentRecipeDetailModalProps) {
	const [copiedStep, setCopiedStep] = useState<string | null>(null);

	const recipe = row
		? MANUAL_RECIPES.find((item) => item.id === row.id)
		: undefined;

	const ingredientLabels = recipe
		? recipe.ingredients.map((ing) => {
				const raw = RAW_REAGENTS.find((r) => r.no === ing.reagentNo);
				const name = raw ? `${raw.nameKr} (${raw.formula})` : `원시약 #${ing.reagentNo}`;
				const unit = raw?.unit || "";
				return `${name}: ${ing.amount}${unit}`;
			})
		: [];

	const usageText = recipe
		? [
				`${recipe.batchVolumeL}L 기준`,
				recipe.defaultMonthlyL != null ? `월 ${recipe.defaultMonthlyL}L` : null,
				recipe.storage ? `보관: ${recipe.storage}` : null,
			]
				.filter(Boolean)
				.join(" · ")
		: "";

	const handleCopy = (text: string) => {
		navigator.clipboard.writeText(text);
		setCopiedStep(text);
		setTimeout(() => setCopiedStep(null), 1500);
	};

	return (
		<Modal
			isOpen={Boolean(row)}
			onClose={onClose}
			title={recipe?.productName || row?.reagentName || row?.device || "조제법"}
			subtitle={
				row
					? `${row.category}${row.company ? ` · ${row.company}` : ""}${row.device ? ` (${row.device})` : ""}`
					: undefined
			}
			icon={BookOpen}
			size="standard"
		>
			{recipe ? (
				<div className="space-y-3">
					<div className="flex items-center justify-between text-xs px-1">
						<span className="font-bold text-[#64748b] dark:text-[#a1a1aa]">
							제조 / 월 사용량
						</span>
						<span className="font-black text-[#0f172a] dark:text-white">
							{usageText}
						</span>
					</div>

					{ingredientLabels.length > 0 && (
						<div className="p-2.5 rounded-xl bg-[#f8fafc] dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] space-y-1">
							<div className="text-[10.5px] font-bold text-[#64748b] dark:text-[#a1a1aa]">
								구성 시약
							</div>
							<ul className="text-xs space-y-0.5 text-[#0f172a] dark:text-[#f4f4f5]">
								{ingredientLabels.map((ing) => (
									<li key={ing}>• {ing}</li>
								))}
							</ul>
						</div>
					)}

					<div className="p-2.5 rounded-xl bg-[#f8fafc] dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] space-y-1.5">
						<div className="text-[10.5px] font-bold text-[#64748b] dark:text-[#a1a1aa]">
							조제법
						</div>
						<div className="space-y-1">
							<div className="flex items-start justify-between gap-2 p-2 rounded-lg bg-white dark:bg-[#09090b] border border-[#e2e8f0] dark:border-[#22222a] text-xs">
								<span className="break-keep font-medium">
									{recipe.methodText}
								</span>
								<button
									type="button"
									onClick={() => handleCopy(recipe.methodText)}
									className="text-[#64748b] hover:text-[#0f172a] dark:hover:text-white shrink-0 p-0.5 cursor-pointer"
									title="복사"
								>
									{copiedStep === recipe.methodText ? (
										<Check size={13} className="text-emerald-500" />
									) : (
										<Copy size={13} />
									)}
								</button>
							</div>
						</div>
					</div>
				</div>
			) : (
				<div className="py-8 text-center text-xs text-[#64748b] dark:text-[#a1a1aa]">
					등록된 조제법 정보가 없습니다.
				</div>
			)}
		</Modal>
	);
}
