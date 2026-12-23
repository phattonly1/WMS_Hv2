"use client";

import { useEffect, useState } from "react";
import OtpGate from "@/components/OtpGate";
import DocsClientView from "./components/DocsClientView";
import type { ManualCategory } from "./types";

function DocsProtectedContent() {
	const [categories, setCategories] = useState<ManualCategory[] | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		async function loadManuals() {
			try {
				const res = await fetch("/api/docs/manuals", { cache: "no-store" });
				if (!res.ok) {
					const data = (await res.json().catch(() => null)) as {
						error?: string;
					} | null;
					throw new Error(
						data?.error || `매뉴얼을 불러오지 못했습니다. (${res.status})`,
					);
				}
				const data = (await res.json()) as { categories: ManualCategory[] };
				if (!cancelled) {
					setCategories(data.categories);
				}
			} catch (err) {
				if (!cancelled) {
					setError(
						err instanceof Error
							? err.message
							: "매뉴얼을 불러오는 중 오류가 발생했습니다.",
					);
				}
			}
		}
		loadManuals();
		return () => {
			cancelled = true;
		};
	}, []);

	if (error) {
		return (
			<div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
				<div className="max-w-sm w-full rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-6 text-center space-y-2">
					<p className="text-sm font-semibold text-red-600 dark:text-red-400">
						접근 오류
					</p>
					<p className="text-xs text-slate-600 dark:text-slate-400">{error}</p>
				</div>
			</div>
		);
	}

	if (!categories) {
		return (
			<div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
				<div className="text-sm text-slate-500 dark:text-slate-400">
					매뉴얼 불러오는 중...
				</div>
			</div>
		);
	}

	return <DocsClientView initialCategories={categories} />;
}

export default function DocsPage() {
	return (
		<OtpGate>
			<DocsProtectedContent />
		</OtpGate>
	);
}
