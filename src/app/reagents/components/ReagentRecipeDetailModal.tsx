"use client";

import { BookOpen, Check, Copy } from "lucide-react";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { REAGENT_CATALOG } from "@/lib/reagentCatalog";
import type { ReagentRowSpec } from "../constants";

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
		? REAGENT_CATALOG.find((item) => item.id === row.id)
		: undefined;

	const handleCopy = (text: string) => {
		navigator.clipboard.writeText(text);
		setCopiedStep(text);
		setTimeout(() => setCopiedStep(null), 1500);
	};

	return (
		<Modal
			isOpen={Boolean(row)}
			onClose={onClose}
			title={recipe?.name || row?.reagentName || row?.device || "조제법"}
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
							{recipe.usage}
						</span>
					</div>

					{recipe.ingredients.length > 0 && (
						<div className="p-2.5 rounded-xl bg-[#f8fafc] dark:bg-[#16161c] border border-[#d7dfe9] dark:border-[#2a2a32] space-y-1">
							<div className="text-[10.5px] font-bold text-[#64748b] dark:text-[#a1a1aa]">
								구성 시약
							</div>
							<ul className="text-xs space-y-0.5 text-[#0f172a] dark:text-[#f4f4f5]">
								{recipe.ingredients.map((ing) => (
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
							{recipe.steps.map((step) => (
								<div
									key={step}
									className="flex items-start justify-between gap-2 p-2 rounded-lg bg-white dark:bg-[#09090b] border border-[#e2e8f0] dark:border-[#22222a] text-xs"
								>
									<span className="break-keep font-medium">{step}</span>
									<button
										type="button"
										onClick={() => handleCopy(step)}
										className="text-[#64748b] hover:text-[#0f172a] dark:hover:text-white shrink-0 p-0.5 cursor-pointer"
										title="복사"
									>
										{copiedStep === step ? (
											<Check size={13} className="text-emerald-500" />
										) : (
											<Copy size={13} />
										)}
									</button>
								</div>
							))}
						</div>
					</div>

					{recipe.caution && (
						<div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] font-medium text-amber-700 dark:text-amber-300">
							{recipe.caution}
						</div>
					)}
				</div>
			) : (
				<div className="py-8 text-center text-xs text-[#64748b] dark:text-[#a1a1aa]">
					등록된 조제법 정보가 없습니다.
				</div>
			)}
		</Modal>
	);
}
