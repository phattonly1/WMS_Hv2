export type ReagentCategory = "TOC" | "TP" | "TN" | "Phenol" | "중금속" | "기타";

export interface ReagentOrderSheet {
	id: string;
	title: string;
	deadline: string;
	deliveryDate: string;
	sortOrder: number;
	cells: Record<string, Partial<Record<string, string>>>;
	createdAt?: string;
}

export interface ReagentRowSpec {
	id: string;
	category: ReagentCategory;
	device: string;
	company: string;
	reagentName: string;
	lastYearAvg: string;
	manualAvg: string;
	defaultVolume: number;
	mobileBadge?: string;
}


export const SUMMARY_SHEET_ID = "__SUMMARY__";
export const VOLUME_OPTIONS = [1, 2, 5, 10] as const;

interface ParsedCellResult {
	buckets: Record<number, number>; // { 1: count, 2: count, 5: count, 10: count }
	total: number;
	breakdownText: string; // e.g. "5L × 2개" or "5L × 2개 + 2L × 1개"
	isFormula: boolean;
}

/**
 * 셀 문자열("5 × 2", "5 × 2 + 2 × 1", "10" 등)을 파싱하여 용량별 개수와 총합(L)을 산출
 */
export function parseCellExpression(
	raw: string | undefined,
	defaultVol = 5,
): ParsedCellResult {
	const emptyBuckets: Record<number, number> = { 1: 0, 2: 0, 5: 0, 10: 0 };
	if (!raw) {
		return {
			buckets: emptyBuckets,
			total: 0,
			breakdownText: "0L",
			isFormula: false,
		};
	}

	const trimmed = raw.trim();
	if (!trimmed || trimmed === "-" || trimmed === "0") {
		return {
			buckets: emptyBuckets,
			total: 0,
			breakdownText: "0L",
			isFormula: false,
		};
	}

	const parts = trimmed.split("+").map((s) => s.trim());
	let total = 0;
	let hasFormula = false;

	for (const part of parts) {
		const multMatch = part.match(
			/^(\d+(?:\.\d+)?)\s*[L]?\s*[xX×*]\s*(\d+(?:\.\d+)?)/i,
		);
		if (multMatch) {
			const vol = Number(multMatch[1]);
			const cnt = Number(multMatch[2]);
			if (Number.isFinite(vol) && Number.isFinite(cnt) && vol > 0 && cnt > 0) {
				emptyBuckets[vol] = (emptyBuckets[vol] || 0) + cnt;
				total += vol * cnt;
				hasFormula = true;
			}
			continue;
		}

		const singleNum = Number(part.replace(/L$/i, ""));
		if (Number.isFinite(singleNum) && singleNum > 0) {
			total += singleNum;
			if (
				defaultVol > 0 &&
				singleNum >= defaultVol &&
				singleNum % defaultVol === 0 &&
				(defaultVol === 1 ||
					defaultVol === 2 ||
					defaultVol === 5 ||
					defaultVol === 10)
			) {
				emptyBuckets[defaultVol] =
					(emptyBuckets[defaultVol] || 0) + singleNum / defaultVol;
			} else if (
				singleNum === 1 ||
				singleNum === 2 ||
				singleNum === 5 ||
				singleNum === 10
			) {
				emptyBuckets[singleNum] = (emptyBuckets[singleNum] || 0) + 1;
			} else {
				emptyBuckets[1] = (emptyBuckets[1] || 0) + singleNum;
			}
		}
	}

	total = Number(total.toFixed(2));
	const breakdownParts: string[] = [];
	for (const v of [10, 5, 2, 1]) {
		const c = emptyBuckets[v] || 0;
		if (c > 0) {
			breakdownParts.push(`${v}L × ${c}개`);
		}
	}

	return {
		buckets: emptyBuckets,
		total,
		breakdownText:
			breakdownParts.length > 0 ? breakdownParts.join(" + ") : `${total}L`,
		isFormula: hasFormula || breakdownParts.length > 0,
	};
}

/**
 * 회차 제목에서 ' 시약 주문' 및 괄호 내용(예: '(5/18 납기)', '(8/28 마감)') 정리
 * 예: '3차 시약 주문 (5/18 납기)' -> '3차'
 */
export function formatSheetShortTitle(title: string): string {
	return title
		.replace(/\s*시약\s*주문/g, "")
		.replace(/\s*\([^)]*\)/g, "")
		.trim();
}

/**
 * 마감일 문자열(예: '10/23', '9/30', '2026-10-23')을 기반으로 D-Day 태그 정보 계산
 */
export function getDeadlineDDay(deadline: string | undefined): {
	text: string;
	badgeClass: string;
} | null {
	if (!deadline || deadline === "-" || !deadline.trim()) return null;

	const parts = deadline.match(/(\d{1,4})[./-](\d{1,2})(?:[./-](\d{1,2}))?/);
	if (!parts) return null;

	const now = new Date();
	const currentYear = now.getFullYear();

	let year = currentYear;
	let month: number;
	let day: number;

	if (parts[3]) {
		year = Number(parts[1]);
		month = Number(parts[2]);
		day = Number(parts[3]);
	} else if (parts[2]) {
		month = Number(parts[1]);
		day = Number(parts[2]);
	} else {
		return null;
	}

	const target = new Date(year, month - 1, day, 23, 59, 59);
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const diffMs = target.getTime() - today.getTime();
	const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

	if (diffDays < 0) {
		return {
			text: "마감",
			badgeClass:
				"bg-black/5 dark:bg-white/5 text-[#64748b] dark:text-[#64748b] border-transparent",
		};
	}
	if (diffDays === 0) {
		return {
			text: "D-Day",
			badgeClass:
				"bg-rose-500/15 text-rose-600 dark:text-[#f43f5e] border-rose-500/30",
		};
	}
	if (diffDays <= 3) {
		return {
			text: `D-${diffDays}`,
			badgeClass:
				"bg-amber-500/15 text-amber-600 dark:text-[#f59e0b] border-amber-500/30",
		};
	}
	return {
		text: `D-${diffDays}`,
		badgeClass:
			"bg-blue-500/15 text-[#2563eb] dark:text-[#2563eb] border-blue-500/30",
	};
}

/**
 * 용량별 개수 버킷을 DB/엑셀 저장용 문자열로 직렬화
 * - 단일 용량일 때: "5 × 2" (엑셀 원본 포맷 호환)
 * - 복합 용량일 때: "5 × 2 + 2 × 1"
 */
export function serializeBuckets(buckets: Record<number, number>): string {
	const active = [10, 5, 2, 1].filter((v) => (buckets[v] || 0) > 0);
	if (active.length === 0) return "";
	return active.map((v) => `${v} × ${buckets[v]}`).join(" + ");
}

/**
 * 시약명을 화면 표시용으로 다듬기 (불필요한 접미사만 정리하고 원래 시약명 유지)
 */
export function shortenReagentName(name: string): string {
	return name
		.replace(" 혼합용액", "")
		.replace(/구형/g, "구")
		.replace(/신형/g, "신")
		.replace(/알칼리\s+과황산칼륨/g, "알칼리과황산칼륨")
		.replace(/수산화나트륨\s*2%/g, "수산화나트륨")
		.replace(/염산용액\(1\+16\)/g, "염산")
		.replace(/염산용액/g, "염산");
}

/**
 * 모바일 리스트/그리드에서 시약명 및 제조사 배지 생성
 */
export function getMobileReagentLabel(row: ReagentRowSpec): {
	mainName: string;
	companyBadge?: string;
} {
	if (!row.reagentName) {
		return {
			mainName: row.device,
			companyBadge: row.mobileBadge,
		};
	}
	const shortName = shortenReagentName(row.reagentName);
	if (row.mobileBadge) {
		return { mainName: shortName, companyBadge: row.mobileBadge };
	}
	const companyBadge =
		row.company === "백년기술"
			? "백년기술"
			: row.company === "동일시마즈"
				? "시마즈"
				: row.company === "코비"
					? "코비"
					: row.company
						? row.company.slice(0, 4)
						: undefined;

	return { mainName: shortName, companyBadge };
}
