"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

interface CopyToolFileButtonProps {
	file: string;
	label?: string;
}

export function CopyToolFileButton({
	file,
	label = "내용 복사",
}: CopyToolFileButtonProps) {
	const [copied, setCopied] = useState(false);

	const handleCopy = async () => {
		try {
			const res = await fetch(file);
			if (!res.ok) throw new Error("파일 로드 실패");
			const text = await res.text();
			await navigator.clipboard.writeText(text);
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		} catch (err) {
			console.error("클립보드 복사 실패:", err);
			alert("복사에 실패했습니다. 새 탭에서 열어 직접 복사해 주세요.");
		}
	};

	return (
		<button
			type="button"
			onClick={handleCopy}
			className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
				copied
					? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
					: "text-[#64748b] dark:text-[#a1a1aa] hover:text-violet-600 dark:hover:text-violet-400 hover:bg-black/5 dark:hover:bg-white/5"
			}`}
			title={copied ? "복사 완료!" : label}
			aria-label={label}
		>
			{copied ? (
				<Check className="w-3.5 h-3.5" />
			) : (
				<Copy className="w-3.5 h-3.5" />
			)}
		</button>
	);
}
