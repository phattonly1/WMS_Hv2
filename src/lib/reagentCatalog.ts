import type { Station } from "@/app/map/stationData";

export type CatalogCategory =
	| "TOC"
	| "TN"
	| "TP"
	| "BIO"
	| "Phenol"
	| "중금속"
	| "공통표준";

export type OrderRowCategory =
	| "TOC"
	| "TP"
	| "TN"
	| "Phenol"
	| "중금속"
	| "기타";

export interface CatalogOrderSpec {
	id: string;
	category: OrderRowCategory;
	device: string;
	company: string;
	reagentName: string;
	lastYearAvg: string;
	manualAvg: string;
	defaultVolume: number;
	mobileBadge?: string;
}

export interface ReagentCatalogItem {
	id: string;
	name: string;
	category: CatalogCategory;
	manufacturer: string;
	/** station_assets.model 문자열과 매칭할 키워드 목록 (대소문자 무시 부분 일치) */
	equipmentTypes: string[];
	ingredients: string[];
	steps: string[];
	usage: string;
	caution?: string;
	orderSpec?: CatalogOrderSpec;
}

export interface StationGroupConfig {
	id?: string;
	year: number;
	name: string;
	stationNames: string[];
	sortOrder: number;
}

/**
 * 장비–시약 통합 마스터 카탈로그
 * - docs/modals/reagent (조제법 모달)
 * - /reagents/2026 (26년 제조시약 주문 및 동적 녹색 셀 계산)
 */
export const REAGENT_CATALOG: ReagentCatalogItem[] = [
	// ============================================================
	// 1. TOC (기존 한강수계 + 평택)
	// ============================================================
	{
		id: "toc-hcl",
		name: "염산",
		category: "TOC",
		manufacturer: "시마즈",
		equipmentTypes: ["TOC-4200", "TOC-4110", "시마즈"],
		ingredients: ["HCl(염산, 36.46 / 35%)", "증류수"],
		steps: ["염산 332mL + 증류수 = 2,000mL"],
		usage: "0.88 L/월",
		orderSpec: {
			id: "toc-hcl",
			category: "TOC",
			device: "TOC-4200,4110",
			company: "동일시마즈",
			reagentName: "염산",
			lastYearAvg: "0.5",
			manualAvg: "0.7",
			defaultVolume: 1,
		},
	},
	{
		id: "toc-na2s2o8-old",
		name: "과황산나트륨 (구형)",
		category: "TOC",
		manufacturer: "KOBI",
		equipmentTypes: ["HATA-2000", "HATA-4000"],
		ingredients: ["Na₂S₂O₈(과황산나트륨, 238.09 / 98%)"],
		steps: ["과황산나트륨 1,190g + 증류수 = 5,000mL"],
		usage: "3.46 L/월",
		orderSpec: {
			id: "toc-na2s2o8-old",
			category: "TOC",
			device: "HATA-4000",
			company: "코비",
			reagentName: "과황산나트륨(구형)",
			lastYearAvg: "2.1",
			manualAvg: "3.7",
			defaultVolume: 5,
		},
	},
	{
		id: "toc-na2s2o8-new",
		name: "과황산나트륨 (신형)",
		category: "TOC",
		manufacturer: "KOBI",
		equipmentTypes: ["HATA-4000B", "HATA-4000H"],
		ingredients: ["Na₂S₂O₈(과황산나트륨, 238.09 / 98%)"],
		steps: ["과황산나트륨 595g + 증류수 = 5,000mL"],
		usage: "2.63 L/월",
		orderSpec: {
			id: "toc-na2s2o8-new",
			category: "TOC",
			device: "HATA-4000B",
			company: "코비",
			reagentName: "과황산나트륨(신형)",
			lastYearAvg: "1",
			manualAvg: "1.5",
			defaultVolume: 5,
		},
	},
	{
		id: "toc-h3po4",
		name: "인산",
		category: "TOC",
		manufacturer: "KOBI",
		equipmentTypes: ["HATA-2000", "HATA-4000", "HATA-4000B", "HATA-4000H"],
		ingredients: ["H₃PO₄(인산, 98 / 85.0%)"],
		steps: ["인산 588mL + 증류수 = 5,000mL"],
		usage: "4.42~5.8 L/월",
		orderSpec: {
			id: "toc-h3po4",
			category: "TOC",
			device: "HATA-4000, 4000B",
			company: "코비",
			reagentName: "인산",
			lastYearAvg: "1.4",
			manualAvg: "5.4",
			defaultVolume: 5,
		},
	},
	{
		id: "toc-bl-na2s2o8",
		name: "과황산나트륨 (Star TOCk)",
		category: "TOC",
		manufacturer: "비엘프로세스",
		equipmentTypes: ["Star TOCk", "Star TOCK", "비엘프로세스"],
		ingredients: ["Na₂S₂O₈(과황산나트륨, 238.09 / 98%)"],
		steps: ["과황산나트륨 1,190g + 증류수 = 5,000mL"],
		usage: "1.5 L/월",
		orderSpec: {
			id: "toc-bl-na2s2o8",
			category: "TOC",
			device: "Star TOCk",
			company: "비엘프로세스",
			reagentName: "과황산나트륨",
			lastYearAvg: "",
			manualAvg: "1.5",
			defaultVolume: 5,
		},
	},
	{
		id: "toc-bl-h3po4",
		name: "인산 (Star TOCk)",
		category: "TOC",
		manufacturer: "비엘프로세스",
		equipmentTypes: ["Star TOCk", "Star TOCK", "비엘프로세스"],
		ingredients: ["H₃PO₄(인산, 98 / 85.0%)"],
		steps: ["인산 176mL + 증류수 = 5,000mL"],
		usage: "1.5 L/월",
		orderSpec: {
			id: "toc-bl-h3po4",
			category: "TOC",
			device: "Star TOCk",
			company: "비엘프로세스",
			reagentName: "인산",
			lastYearAvg: "",
			manualAvg: "1.5",
			defaultVolume: 5,
		},
	},
	// 평택 TOC (MoniLyzer TOC-2040)
	{
		id: "pt-toc-persulfate",
		name: "과황산나트륨 용액 (MoniLyzer TOC)",
		category: "TOC",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TOC-2040"],
		ingredients: ["Sodium Persulfate (Na₂S₂O₈) 1,190g"],
		steps: ["과황산나트륨(Na₂S₂O₈) 1,190g + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		caution: "유통기한 최소 6개월 / 유해화학물질 해당 (23.8%)",
		orderSpec: {
			id: "pt-toc-persulfate",
			category: "TOC",
			device: "MoniLyzer TOC-2040",
			company: "BL프로세스",
			reagentName: "과황산나트륨 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-toc-phosphoric",
		name: "인산 용액 (MoniLyzer TOC)",
		category: "TOC",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TOC-2040"],
		ingredients: ["Phosphoric acid (H₃PO₄) 175mL"],
		steps: ["인산(H₃PO₄) 175mL + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		caution: "유통기한 최소 12개월 (3.5%)",
		orderSpec: {
			id: "pt-toc-phosphoric",
			category: "TOC",
			device: "MoniLyzer TOC-2040",
			company: "BL프로세스",
			reagentName: "인산 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},

	// ============================================================
	// 2. TN (기존 한강수계 + 평택 TN_Cd)
	// ============================================================
	{
		id: "tn-robo-alk-k2s2o8",
		name: "알칼리 과황산칼륨",
		category: "TN",
		manufacturer: "백년기술",
		equipmentTypes: ["Robochem TN-2060", "Robochem A2-TN", "Robochem A4-TN"],
		ingredients: ["K₂S₂O₈(과황산칼륨) 150g", "NaOH(수산화나트륨) 200g"],
		steps: ["과황산칼륨 150g + 수산화나트륨 200g + 증류수 = 5,000mL"],
		usage: "2.92 L/월",
		orderSpec: {
			id: "tn-robo-alk-k2s2o8",
			category: "TN",
			device: "Robochem 전체",
			company: "백년기술",
			reagentName: "알칼리 과황산칼륨",
			lastYearAvg: "0.5",
			manualAvg: "1.5",
			defaultVolume: 5,
		},
	},
	{
		id: "tn-robo-hcl",
		name: "염산 용액(1+16)",
		category: "TN",
		manufacturer: "백년기술",
		equipmentTypes: ["Robochem TN-2060", "Robochem A2-TN", "Robochem A4-TN"],
		ingredients: ["HCl(염산, 36.46 / 35%)"],
		steps: ["염산 120mL + 증류수 1,920mL (또는 240mL + 3,840mL)"],
		usage: "4.67 L/월",
		orderSpec: {
			id: "tn-robo-hcl",
			category: "TN",
			device: "Robochem 전체",
			company: "백년기술",
			reagentName: "염산용액(1+16)",
			lastYearAvg: "1",
			manualAvg: "2.9",
			defaultVolume: 5,
		},
	},
	{
		id: "tn-hatn2000-alk",
		name: "알칼리 과황산칼륨 (HATN-2000)",
		category: "TN",
		manufacturer: "KOBI",
		equipmentTypes: ["HATN-2000"],
		ingredients: ["K₂S₂O₈(과황산칼륨) 60g", "NaOH(수산화나트륨) 80g"],
		steps: ["수산화나트륨 80g + 과황산칼륨 60g + 증류수 = 2,000mL"],
		usage: "4.42 L/월",
		orderSpec: {
			id: "tn-hatn2000-alk",
			category: "TN",
			device: "HATN-2000",
			company: "코비",
			reagentName: "알칼리 과황산칼륨",
			lastYearAvg: "1.3",
			manualAvg: "3.6",
			defaultVolume: 5,
		},
	},
	{
		id: "tn-hatn2000-hcl",
		name: "염산 용액 (HATN-2000)",
		category: "TN",
		manufacturer: "KOBI",
		equipmentTypes: ["HATN-2000"],
		ingredients: ["HCl(염산, 36.46 / 35%)"],
		steps: ["염산 500mL + 증류수 = 5,000mL"],
		usage: "8.06 L/월",
		orderSpec: {
			id: "tn-hatn2000-hcl",
			category: "TN",
			device: "HATN-2000",
			company: "코비",
			reagentName: "염산용액",
			lastYearAvg: "2",
			manualAvg: "6.5",
			defaultVolume: 5,
		},
	},
	{
		id: "tn-hatn4000-alk",
		name: "알칼리 과황산칼륨 (HATN-4000)",
		category: "TN",
		manufacturer: "KOBI",
		equipmentTypes: ["HATN-4000"],
		ingredients: ["K₂S₂O₈(과황산칼륨) 60g", "NaOH(수산화나트륨) 80g"],
		steps: ["수산화나트륨 80g + 과황산칼륨 60g + 증류수 = 2,000mL"],
		usage: "2.86 L/월",
		orderSpec: {
			id: "tn-hatn4000-alk",
			category: "TN",
			device: "HATN-4000",
			company: "코비",
			reagentName: "알칼리 과황산칼륨",
			lastYearAvg: "2.3",
			manualAvg: "2.2",
			defaultVolume: 5,
		},
	},
	{
		id: "tn-hatn4000-hcl",
		name: "염산 용액 (HATN-4000)",
		category: "TN",
		manufacturer: "KOBI",
		equipmentTypes: ["HATN-4000"],
		ingredients: ["HCl(염산, 36.46 / 35%)"],
		steps: ["염산 500mL + 증류수 = 5,000mL"],
		usage: "3.64 L/월",
		orderSpec: {
			id: "tn-hatn4000-hcl",
			category: "TN",
			device: "HATN-4000",
			company: "코비",
			reagentName: "염산용액",
			lastYearAvg: "3.5",
			manualAvg: "2.9",
			defaultVolume: 5,
		},
	},
	{
		id: "tn-moni-k2s2o8",
		name: "과황산칼륨 용액 (Moni-TN)",
		category: "TN",
		manufacturer: "Moni",
		equipmentTypes: ["Moni-TN 5100", "Moni-TN"],
		ingredients: ["K₂S₂O₈(과황산칼륨) 200g"],
		steps: ["과황산칼륨 200g + 증류수 = 5,000mL"],
		usage: "2.1 L/월",
		orderSpec: {
			id: "tn-moni-k2s2o8",
			category: "TN",
			device: "Moni-TN 5100",
			company: "Moni",
			reagentName: "과황산칼륨 용액",
			lastYearAvg: "",
			manualAvg: "2.1",
			defaultVolume: 5,
		},
	},
	{
		id: "tn-moni-buffer",
		name: "버퍼 용액 (Moni-TN)",
		category: "TN",
		manufacturer: "Moni",
		equipmentTypes: ["Moni-TN 5100", "Moni-TN"],
		ingredients: ["H₃BO₃(붕산) 285g", "NaOH 240g"],
		steps: ["붕산 285g + 수산화나트륨 240g + 증류수 = 5,000mL"],
		usage: "4.73 L/월",
		orderSpec: {
			id: "tn-moni-buffer",
			category: "TN",
			device: "Moni-TN 5100",
			company: "Moni",
			reagentName: "버퍼 용액",
			lastYearAvg: "",
			manualAvg: "4.7",
			defaultVolume: 5,
		},
	},
	{
		id: "tn-moni-wash",
		name: "세척액 (Moni-TN)",
		category: "TN",
		manufacturer: "Moni",
		equipmentTypes: ["Moni-TN 5100", "Moni-TN"],
		ingredients: ["HCl(염산, 36.46 / 35%)"],
		steps: ["염산 420mL + 증류수 = 5,000mL"],
		usage: "14.19 L/월",
		orderSpec: {
			id: "tn-moni-wash",
			category: "TN",
			device: "Moni-TN 5100",
			company: "Moni",
			reagentName: "세척액",
			lastYearAvg: "",
			manualAvg: "14.2",
			defaultVolume: 5,
		},
	},
	// 평택 TN_Cd (MoniLyzer TN(Cd)-1100)
	{
		id: "pt-tn-oxidizing",
		name: "과황산칼륨 용액 (MoniLyzer TN)",
		category: "TN",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TN(Cd)-1100"],
		ingredients: ["Potassium persulfate (K₂S₂O₈) 200g"],
		steps: ["과황산칼륨(K₂S₂O₈) 200g + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		caution: "18–25°C 암소 밀봉 보관, 유효기간 6개월 (4%)",
		orderSpec: {
			id: "pt-tn-oxidizing",
			category: "TN",
			device: "MoniLyzer TN(Cd)-1100",
			company: "BL프로세스",
			reagentName: "과황산칼륨 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-tn-buffer",
		name: "버퍼 용액 (MoniLyzer TN)",
		category: "TN",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TN(Cd)-1100"],
		ingredients: [
			"Ammonium chloride (NH₄Cl) 750g",
			"28% Ammonia (28% NH₃) 134.4mL",
		],
		steps: ["염화암모늄(NH₄Cl) 750g + 28% 암모니아수 134.4mL + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		caution: "서늘한 곳 밀폐 보관, 최소 6개월 (NH₄Cl 15%, NH₃ 0.68%)",
		orderSpec: {
			id: "pt-tn-buffer",
			category: "TN",
			device: "MoniLyzer TN(Cd)-1100",
			company: "BL프로세스",
			reagentName: "버퍼 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-tn-nedd",
		name: "NEDD 발색시약 (MoniLyzer TN)",
		category: "TN",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TN(Cd)-1100"],
		ingredients: [
			"Phosphoric acid (H₃PO₄) 600mL",
			"Sulfanilamide (C₆H₈N₂O₂S) 200g",
			"Hydrochloric acid (HCl) 25mL",
			"NEDD (C₁₂H₁₆Cl₂N₂) 7.5g",
		],
		steps: [
			"인산 600mL + 설파닐아미드 200g + 염산 25mL + NEDD 7.5g + 증류수 = 5,000mL",
		],
		usage: "5L 단위 제조",
		caution: "암소 냉장(8–15°C) 보관, 최소 3개월",
		orderSpec: {
			id: "pt-tn-nedd",
			category: "TN",
			device: "MoniLyzer TN(Cd)-1100",
			company: "BL프로세스",
			reagentName: "NEDD 발색시약",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-tn-digestion-buffer",
		name: "분해 버퍼 용액 (MoniLyzer TN)",
		category: "TN",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TN(Cd)-1100"],
		ingredients: [
			"Sodium hydroxide (NaOH) 60g",
			"Boric acid (H₃BO₃) 120g",
		],
		steps: ["수산화나트륨 60g + 붕산 120g + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		caution: "최소 12개월 / 붕산 유해화학물질 해당 (2.4%)",
		orderSpec: {
			id: "pt-tn-digestion-buffer",
			category: "TN",
			device: "MoniLyzer TN(Cd)-1100",
			company: "BL프로세스",
			reagentName: "분해 버퍼 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-tn-cleaning",
		name: "세척액 (MoniLyzer TN)",
		category: "TN",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TN(Cd)-1100"],
		ingredients: ["Ethyl Alcohol 99.9% (C₂H₅OH) 1,250mL"],
		steps: ["에탄올(99.9%) 1,250mL + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		orderSpec: {
			id: "pt-tn-cleaning",
			category: "TN",
			device: "MoniLyzer TN(Cd)-1100",
			company: "BL프로세스",
			reagentName: "세척액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},

	// ============================================================
	// 3. TP (기존 한강수계 + 평택)
	// ============================================================
	{
		id: "tp-robo-molyb-old",
		name: "몰리브덴산 혼합용액 (구형)",
		category: "TP",
		manufacturer: "백년기술",
		equipmentTypes: ["Robochem TP", "Robochem TP-2002"],
		ingredients: ["황산 250mL", "몰리 100g", "안티 25g"],
		steps: [
			"(1) 황산 250mL + 증류수 = 1,000mL",
			"(2) 몰리 100g + 증류수 = 1,000mL",
			"(3) 안티 25g + 증류수 = 1,000mL",
			"혼합비: (1)350mL : (2)125mL : (3)20mL",
		],
		usage: "0.73 L/월",
		caution: "황산 주의, 냉장보관",
		orderSpec: {
			id: "tp-robo-molyb-old",
			category: "TP",
			device: "Robochem TP",
			company: "백년기술",
			reagentName: "몰리브덴산 혼합용액(구)",
			lastYearAvg: "1.9",
			manualAvg: "0.4",
			defaultVolume: 1,
		},
	},
	{
		id: "tp-robo-molyb-new",
		name: "몰리브덴산 혼합용액 (신형)",
		category: "TP",
		manufacturer: "백년기술",
		equipmentTypes: ["Robochem A4-TP", "Robochem-A4-TP"],
		ingredients: [
			"몰리브덴산암모늄 50g",
			"안티모니칼륨주석산염 12.5g",
			"황산(95%) 368mL",
		],
		steps: [
			"(1) 몰리 50g + 증류수 500mL",
			"(2) 안티 12.5g + 증류수 500mL",
			"황산 368mL + (1) + (2) + 증류수 = 4,000mL",
		],
		usage: "0.73 L/월",
		caution: "황산 주의, 냉장보관",
		orderSpec: {
			id: "tp-robo-molyb-new",
			category: "TP",
			device: "Robochem-A4-TP",
			company: "백년기술",
			reagentName: "몰리브덴산 혼합용액(신)",
			lastYearAvg: "0.6",
			manualAvg: "0.4",
			defaultVolume: 1,
		},
	},
	{
		id: "tp-robo-naoh",
		name: "수산화나트륨 2%",
		category: "TP",
		manufacturer: "백년기술",
		equipmentTypes: ["Robochem TP", "Robochem TP-2002", "Robochem A4-TP", "Robochem-A4-TP"],
		ingredients: ["NaOH(수산화나트륨) 100g"],
		steps: ["수산화나트륨 100g + 증류수 = 5,000mL"],
		usage: "1.17 L/월",
		orderSpec: {
			id: "tp-robo-naoh",
			category: "TP",
			device: "Robochem 전체",
			company: "백년기술",
			reagentName: "수산화나트륨 2%",
			lastYearAvg: "0.5",
			manualAvg: "0.7",
			defaultVolume: 5,
		},
	},
	{
		id: "tp-robo-ascorb-old",
		name: "아스코르빈산 (구형)",
		category: "TP",
		manufacturer: "백년기술",
		equipmentTypes: ["Robochem TP", "Robochem TP-2002"],
		ingredients: ["L(+) Ascorbic acid 500g"],
		steps: ["아스코르빈산 1,000g + 증류수 = 5,000mL"],
		usage: "0.73 L/월",
		caution: "※ 매뉴얼 상 500g이지만, 현재 1000g으로 변경하여 사용 중",
		orderSpec: {
			id: "tp-robo-ascorb-old",
			category: "TP",
			device: "Robochem 전체",
			company: "백년기술",
			reagentName: "아스크로빈산(구)",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 1,
		},
	},
	{
		id: "tp-robo-ascorb-new",
		name: "아스코르빈산 (신형)",
		category: "TP",
		manufacturer: "백년기술",
		equipmentTypes: ["Robochem A4-TP", "Robochem-A4-TP"],
		ingredients: ["L(+) Ascorbic acid 250g"],
		steps: ["아스코르빈산 250g + 증류수 = 5,000mL"],
		usage: "0.73 L/월",
		orderSpec: {
			id: "tp-robo-ascorb-new",
			category: "TP",
			device: "Robochem 전체",
			company: "백년기술",
			reagentName: "아스크로빈산(신)",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 1,
		},
	},
	{
		id: "tp-robo-k2s2o8",
		name: "과황산칼륨 4%",
		category: "TP",
		manufacturer: "백년기술",
		equipmentTypes: ["Robochem TP", "Robochem TP-2002", "Robochem A4-TP", "Robochem-A4-TP"],
		ingredients: ["K₂S₂O₈(과황산칼륨) 200g"],
		steps: ["K₂S₂O₈ 200g + 증류수 = 5,000mL"],
		usage: "1.17~7.2 L/월",
		orderSpec: {
			id: "tp-robo-k2s2o8",
			category: "TP",
			device: "Robochem 전체",
			company: "백년기술",
			reagentName: "과황산칼륨",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "tp-hatp2000-molyb",
		name: "몰리브덴산 혼합용액 (구형)",
		category: "TP",
		manufacturer: "KOBI",
		equipmentTypes: ["HATP-2000"],
		ingredients: [
			"몰리브덴산암모늄 60g",
			"안티 2.4g",
			"설퍼민산 50g",
			"황산 825mL",
		],
		steps: [
			"몰리 60g + 안티 2.4g + 설퍼민산 50g + 황산 825mL + 증류수 = 5,000mL",
		],
		usage: "2.88~1.44 L/월",
		caution: "황산 주의, 냉장보관",
		orderSpec: {
			id: "tp-hatp2000-molyb",
			category: "TP",
			device: "HATP-2000",
			company: "코비",
			reagentName: "몰리브덴산 혼합용액",
			lastYearAvg: "1.1",
			manualAvg: "1.4",
			defaultVolume: 5,
		},
	},
	{
		id: "tp-hatp4000h-molyb",
		name: "몰리브덴산 혼합용액 (신형)",
		category: "TP",
		manufacturer: "KOBI",
		equipmentTypes: ["HATP-4000", "HATP-4000H", "HATP-4000B"],
		ingredients: [
			"몰리브덴산암모늄 60g",
			"안티 2.4g",
			"설퍼민산 50g",
			"황산 602mL",
		],
		steps: [
			"몰리 60g + 안티 2.4g + 설퍼민산 50g + 황산 602mL + 증류수 = 5,000mL",
		],
		usage: "2.88 L/월",
		caution: "황산 주의, 냉장보관",
		orderSpec: {
			id: "tp-hatp4000h-molyb",
			category: "TP",
			device: "HATP-4000H",
			company: "코비",
			reagentName: "몰리브덴산 혼합용액",
			lastYearAvg: "2.5",
			manualAvg: "2.9",
			defaultVolume: 5,
		},
	},
	{
		id: "tp-hatp-ascorb",
		name: "아스코르빈산",
		category: "TP",
		manufacturer: "KOBI",
		equipmentTypes: ["HATP-2000", "HATP-4000", "HATP-4000H", "HATP-4000B"],
		ingredients: ["L(+) Ascorbic acid 28.8g"],
		steps: ["아스코르빈산 28.8g + 증류수 = 2,000mL"],
		usage: "2.88~1.44 L/월",
		orderSpec: {
			id: "tp-hatp-ascorb",
			category: "TP",
			device: "HATP 전체",
			company: "코비",
			reagentName: "아스크로빈산",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "tp-hatp-k2s2o8",
		name: "과황산칼륨 (HATP)",
		category: "TP",
		manufacturer: "KOBI",
		equipmentTypes: ["HATP-2000", "HATP-4000", "HATP-4000H", "HATP-4000B"],
		ingredients: ["K₂S₂O₈(과황산칼륨) 200g"],
		steps: ["K₂S₂O₈ 200g + 증류수 = 5,000mL"],
		usage: "1.17~7.2 L/월",
		orderSpec: {
			id: "tp-hatp-k2s2o8",
			category: "TP",
			device: "HATP 전체",
			company: "코비",
			reagentName: "과황산칼륨",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "tp-moni-k2s2o8",
		name: "과황산칼륨 용액 (Moni-TP)",
		category: "TP",
		manufacturer: "Moni",
		equipmentTypes: ["Moni-TP 3000", "Moni-TP"],
		ingredients: ["K₂S₂O₈(과황산칼륨) 200g"],
		steps: ["과황산칼륨 200g + 증류수 = 5,000mL"],
		usage: "2.1 L/월",
		orderSpec: {
			id: "tp-moni-k2s2o8",
			category: "TP",
			device: "Moni-TP 3000",
			company: "Moni",
			reagentName: "과황산칼륨 용액",
			lastYearAvg: "",
			manualAvg: "2.1",
			defaultVolume: 5,
		},
	},
	{
		id: "tp-moni-h2so4",
		name: "황산 용액 (Moni-TP)",
		category: "TP",
		manufacturer: "Moni",
		equipmentTypes: ["Moni-TP 3000", "Moni-TP"],
		ingredients: ["H₂SO₄(95%, 황산) 2kg + 230mL"],
		steps: ["H₂SO₄ 2kg + 230mL + 증류수 = 5,000mL"],
		usage: "2.1 L/월",
		orderSpec: {
			id: "tp-moni-h2so4",
			category: "TP",
			device: "Moni-TP 3000",
			company: "Moni",
			reagentName: "황산 용액",
			lastYearAvg: "",
			manualAvg: "2.1",
			defaultVolume: 5,
		},
	},
	{
		id: "tp-moni-reduction",
		name: "리덕션 용액 (Moni-TP)",
		category: "TP",
		manufacturer: "Moni",
		equipmentTypes: ["Moni-TP 3000", "Moni-TP"],
		ingredients: ["메톨 100g", "메타중아황산칼륨 400g"],
		steps: ["메톨 100g + 메타중아황산칼륨 400g + 증류수 = 5,000mL"],
		usage: "1.4 L/월",
		orderSpec: {
			id: "tp-moni-reduction",
			category: "TP",
			device: "Moni-TP 3000",
			company: "Moni",
			reagentName: "리덕션 용액",
			lastYearAvg: "",
			manualAvg: "1.4",
			defaultVolume: 5,
		},
	},
	{
		id: "tp-moni-molyb",
		name: "몰리브덴산 용액 (Moni-TP)",
		category: "TP",
		manufacturer: "Moni",
		equipmentTypes: ["Moni-TP 3000", "Moni-TP"],
		ingredients: ["몰리브덴산암모늄 175g", "구연산 100g", "암모니아수 145mL"],
		steps: ["몰리 175g + 구연산 100g + 암모니아수 145mL + 증류수 = 5,000mL"],
		usage: "1.4 L/월",
		orderSpec: {
			id: "tp-moni-molyb",
			category: "TP",
			device: "Moni-TP 3000",
			company: "Moni",
			reagentName: "몰리브덴산 용액",
			lastYearAvg: "",
			manualAvg: "1.4",
			defaultVolume: 5,
		},
	},
	// 평택 TP (MoniLyzer TP-1010)
	{
		id: "pt-tp-oxidizing",
		name: "과황산칼륨 용액 (MoniLyzer TP)",
		category: "TP",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TP-1010"],
		ingredients: ["Potassium persulfate (K₂S₂O₈, CAS 7727-21-1) 200g"],
		steps: ["과황산칼륨(K₂S₂O₈) 200g + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		caution: "18–25°C 암소 밀봉 보관, 유효기간 6개월 (4%)",
		orderSpec: {
			id: "pt-tp-oxidizing",
			category: "TP",
			device: "MoniLyzer TP-1010",
			company: "BL프로세스",
			reagentName: "과황산칼륨 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-tp-sulfuric",
		name: "황산 용액 (MoniLyzer TP)",
		category: "TP",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TP-1010"],
		ingredients: ["95% Sulfuric acid (H₂SO₄, CAS 7664-93-9) 300mL"],
		steps: ["95% 황산 300mL + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		caution: "18–25°C 밀봉 보관, 유효기간 1개월 (6%)",
		orderSpec: {
			id: "pt-tp-sulfuric",
			category: "TP",
			device: "MoniLyzer TP-1010",
			company: "BL프로세스",
			reagentName: "황산 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-tp-molybdate",
		name: "몰리브덴산 용액 (MoniLyzer TP)",
		category: "TP",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TP-1010"],
		ingredients: [
			"Ammonium heptamolybdate tetrahydrate 175g",
			"Citric acid monohydrate 100g",
			"95% Sulfuric acid (H₂SO₄) 275mL",
		],
		steps: [
			"몰리브덴산암모늄 175g + 구연산 100g + 95% 황산 275mL + 증류수 = 5,000mL",
		],
		usage: "5L 단위 제조",
		caution: "암소 냉장 보관, 최소 6개월",
		orderSpec: {
			id: "pt-tp-molybdate",
			category: "TP",
			device: "MoniLyzer TP-1010",
			company: "BL프로세스",
			reagentName: "몰리브덴산 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-tp-reduction",
		name: "리덕션 용액 (MoniLyzer TP)",
		category: "TP",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer TP-1010"],
		ingredients: [
			"4-(Methylamino)-phenol sulphate (Metol) 100g",
			"Potassium disulfite (K₂S₂O₅) 400g",
		],
		steps: ["메톨 100g + 메타중아황산칼륨 400g + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		caution: "암소 냉장 보관, 최소 9개월",
		orderSpec: {
			id: "pt-tp-reduction",
			category: "TP",
			device: "MoniLyzer TP-1010",
			company: "BL프로세스",
			reagentName: "리덕션 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},

	// ============================================================
	// 4. Phenol (MoniLyzer-Phenol)
	// ============================================================
	{
		id: "pt-phenol-4aap",
		name: "4-아미노안티피린 용액",
		category: "Phenol",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer-Phenol"],
		ingredients: ["4-Aminoantipyrine (C₁₁H₁₃N₃O) 14g"],
		steps: ["4-아미노안티피린 14g + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		caution: "서늘한 곳 밀폐 보관, 최소 3개월 / 유해화학물질 해당 (0.28%)",
		orderSpec: {
			id: "pt-phenol-4aap",
			category: "Phenol",
			device: "MoniLyzer-Phenol",
			company: "BL프로세스",
			reagentName: "4-아미노안티피린 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-phenol-buffer",
		name: "버퍼 용액 (Phenol)",
		category: "Phenol",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer-Phenol"],
		ingredients: [
			"Potassium chloride (KCl) 107.5g",
			"Potassium hydroxide (KOH) 55.5g",
			"Boric acid (H₃BO₃) 64.5g",
			"Potassium ferricyanide (K₃[Fe(CN)₆]) 43g",
		],
		steps: [
			"염화칼륨 107.5g + 수산화칼륨 55.5g + 붕산 64.5g + 페리시안화칼륨 43g + 증류수 = 5,000mL",
		],
		usage: "5L 단위 제조",
		caution: "서늘한 곳 밀폐 보관, 최소 12개월 / 붕산·페리시안화칼륨 유해화학물질 해당",
		orderSpec: {
			id: "pt-phenol-buffer",
			category: "Phenol",
			device: "MoniLyzer-Phenol",
			company: "BL프로세스",
			reagentName: "버퍼 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-phenol-acid",
		name: "염산 용액 (Phenol)",
		category: "Phenol",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer-Phenol"],
		ingredients: ["Hydrochloric acid (HCl) 50mL"],
		steps: ["염산(HCl) 50mL + 증류수 = 5,000mL"],
		usage: "5L 단위 제조",
		orderSpec: {
			id: "pt-phenol-acid",
			category: "Phenol",
			device: "MoniLyzer-Phenol",
			company: "BL프로세스",
			reagentName: "염산 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 5,
		},
	},
	{
		id: "pt-phenol-stock",
		name: "페놀 표준원액 (1000 PPM)",
		category: "공통표준",
		manufacturer: "BL프로세스",
		equipmentTypes: ["MoniLyzer-Phenol"],
		ingredients: [
			"Phosphoric acid (H₃PO₄) 40mL",
			"Phenol (C₆H₆O) 1.01g",
		],
		steps: ["인산 40mL + 페놀 1.01g + 증류수 = 1,000mL"],
		usage: "1L 단위 제조",
	},

	// ============================================================
	// 5. 중금속 (OVA-7100)
	// ============================================================
	{
		id: "pt-hm-bi-coplate",
		name: "Bi 공도금 전해질 (10L)",
		category: "중금속",
		manufacturer: "BL프로세스",
		equipmentTypes: ["OVA-7100"],
		ingredients: [
			"Sodium acetate (≥EP grade, CH₃COONa) 164g",
			"Glacial acetic acid (CH₃COOH) 120mL",
			"Bismuth STD 1000ppm for AAS 10mL",
		],
		steps: ["아세트산나트륨 164g + 빙초산 120mL + Bi 표준액(1000ppm) 10mL + 증류수 = 10L"],
		usage: "10L 단위 제조",
		orderSpec: {
			id: "pt-hm-bi-coplate",
			category: "중금속",
			device: "OVA-7100",
			company: "BL프로세스",
			reagentName: "Bi 공도금 전해질",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 10,
		},
	},
	{
		id: "pt-hm-bi-plating",
		name: "Bi 도금 용액 (100ppm Bi in 0.1M HNO₃)",
		category: "중금속",
		manufacturer: "BL프로세스",
		equipmentTypes: ["OVA-7100"],
		ingredients: [
			"Bismuth STD 1000ppm for AAS 100mL",
			"70% Nitric acid (HNO₃) 6.34mL",
		],
		steps: ["Bi 표준액(1000ppm) 100mL + 70% 질산 6.34mL + 증류수 = 1L"],
		usage: "1L 단위 제조",
		orderSpec: {
			id: "pt-hm-bi-plating",
			category: "중금속",
			device: "OVA-7100",
			company: "BL프로세스",
			reagentName: "Bi 도금 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 1,
		},
	},
	{
		id: "pt-hm-clac",
		name: "Clac 용액 (10L)",
		category: "중금속",
		manufacturer: "BL프로세스",
		equipmentTypes: ["OVA-7100"],
		ingredients: [
			"Sodium chloride (AR grade, NaCl) 146g",
			"Sodium acetate (AR grade, CH₃COONa) 27g",
			"Glacial acetic acid (CH₃COOH) 12mL",
		],
		steps: ["염화나트륨 146g + 아세트산나트륨 27g + 빙초산 12mL + 증류수 = 10L"],
		usage: "10L 단위 제조",
		orderSpec: {
			id: "pt-hm-clac",
			category: "중금속",
			device: "OVA-7100",
			company: "BL프로세스",
			reagentName: "Clac 용액",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 10,
		},
	},
	{
		id: "pt-hm-std1",
		name: "중금속 표준용액 1 (Zn 5ppm + Cd·Pb 0.1ppm)",
		category: "공통표준",
		manufacturer: "BL프로세스",
		equipmentTypes: ["OVA-7100"],
		ingredients: [
			"Zn STD 1000ppm for AAS 5mL",
			"Cd STD 1000ppm for AAS 0.1mL",
			"Pb STD 1000ppm for AAS 0.1mL",
			"70% Nitric acid (HNO₃) 6.34mL",
		],
		steps: ["Zn 5mL + Cd 0.1mL + Pb 0.1mL + 70% 질산 6.34mL + 증류수 = 1L"],
		usage: "1L 단위 제조",
		orderSpec: {
			id: "pt-hm-std1",
			category: "기타",
			device: "OVA-7100",
			company: "BL프로세스",
			reagentName: "표준용액 1 (Zn/Cd/Pb)",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 1,
		},
	},
	{
		id: "pt-hm-std2",
		name: "중금속 표준용액 2 (Cu 0.1ppm)",
		category: "공통표준",
		manufacturer: "BL프로세스",
		equipmentTypes: ["OVA-7100"],
		ingredients: [
			"Cu STD 1000ppm for AAS 0.1mL",
			"70% Nitric acid (HNO₃) 6.34mL",
		],
		steps: ["Cu 표준액(1000ppm) 0.1mL + 70% 질산 6.34mL + 증류수 = 1L"],
		usage: "1L 단위 제조",
		orderSpec: {
			id: "pt-hm-std2",
			category: "기타",
			device: "OVA-7100",
			company: "BL프로세스",
			reagentName: "표준용액 2 (Cu)",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 1,
		},
	},
	{
		id: "pt-hm-acid",
		name: "염산 용액 (0.05M HCl)",
		category: "중금속",
		manufacturer: "BL프로세스",
		equipmentTypes: ["OVA-7100"],
		ingredients: ["Hydrochloric acid (HCl) 4.30mL"],
		steps: ["염산(HCl) 4.30mL + 증류수 = 1L"],
		usage: "1L 단위 제조",
		orderSpec: {
			id: "pt-hm-acid",
			category: "중금속",
			device: "OVA-7100",
			company: "BL프로세스",
			reagentName: "염산 용액 (0.05M)",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 1,
		},
	},
	{
		id: "pt-hm-ga",
		name: "갈륨 용액 (5ppm Ga in 0.1M HNO₃)",
		category: "중금속",
		manufacturer: "BL프로세스",
		equipmentTypes: ["OVA-7100"],
		ingredients: [
			"Ga STD 1000ppm for AAS 5mL",
			"70% Nitric acid (HNO₃) 6.34mL",
		],
		steps: ["Ga 표준액(1000ppm) 5mL + 70% 질산 6.34mL + 증류수 = 1L"],
		usage: "1L 단위 제조",
		orderSpec: {
			id: "pt-hm-ga",
			category: "중금속",
			device: "OVA-7100",
			company: "BL프로세스",
			reagentName: "갈륨 용액 (5ppm Ga)",
			lastYearAvg: "",
			manualAvg: "",
			defaultVolume: 1,
		},
	},

	// ============================================================
	// 6. BIO (생물감시)
	// ============================================================
	{
		id: "bio-microbe",
		name: "미생물 배양액",
		category: "BIO",
		manufacturer: "KOBI",
		equipmentTypes: ["HATOX-2000", "HATOX", "EasyChem TOX"],
		ingredients: ["글루코즈 2g", "글루타믹산 2g", "수산화나트륨 0.544g"],
		steps: ["글루코즈 2g + 글루타믹산 2g + 수산화나트륨 0.544g + 증류수 = 20L"],
		usage: "52.0 L/월",
	},
	{
		id: "bio-itox",
		name: "염화나트륨 용액 (NaCl)",
		category: "BIO",
		manufacturer: "iTOX",
		equipmentTypes: ["iTOX", "iTOXcontrol"],
		ingredients: ["NaCl(소금) 1kg", "티오황산나트륨 0.015g"],
		steps: ["NaCl 1kg + 티오황산나트륨 0.015g + 증류수 = 5,000mL"],
		usage: "6.5 L/월",
	},
	{
		id: "etc-daphnia",
		name: "물벼룩 배양액 (다프니아)",
		category: "BIO",
		manufacturer: "bbe / 제이엠이엔비",
		equipmentTypes: ["Daphnia Toximeter", "Daphnia", "DaphTOX-monitor"],
		ingredients: [
			"염화칼슘(KCl) 8mg/L",
			"황산마그네슘(MgSO₄) 120mg/L",
			"탄산칼슘(CaSO₄·2H₂O) 120mg/L",
			"탄산수소나트륨(NaHCO₃) 192mg/L",
		],
		steps: [
			"희석수 50%, 25%, 12.5%, 6.25% 비율로 제조",
			"pH 7.6~8.0, 경도 160~180 mg CaCO₃/L",
			"24시간 폭기 후 사용",
		],
		usage: "시험 시 제조",
		caution: "pH 7.6~8.0 유지",
		orderSpec: {
			id: "etc-daphnia",
			category: "기타",
			device: "물벼룩 배양액",
			company: "",
			reagentName: "",
			lastYearAvg: "",
			manualAvg: "10",
			defaultVolume: 10,
		},
	},

	// ============================================================
	// 7. 공통 표준용액
	// ============================================================
	{
		id: "etc-std-toc",
		name: "TOC 표준용액 (1000 PPM)",
		category: "공통표준",
		manufacturer: "공통",
		equipmentTypes: ["COMMON"],
		ingredients: ["KHP (프탈산수소칼륨) 2.125g"],
		steps: ["KHP 2.125g + 증류수 = 1,000mL"],
		usage: "필요 시 제조",
		caution: "시약 순도 보정 권장: 칭량값 = 2.125g ÷ 순도 (예: 99.8% → 2.129g)",
		orderSpec: {
			id: "etc-std-toc",
			category: "기타",
			device: "TOC 표준용액(1,000ppm)",
			company: "",
			reagentName: "",
			lastYearAvg: "1L / 6개월",
			manualAvg: "",
			defaultVolume: 1,
		},
	},
	{
		id: "etc-std-tn",
		name: "TN 표준용액 (1000 PPM)",
		category: "공통표준",
		manufacturer: "공통",
		equipmentTypes: ["COMMON"],
		ingredients: ["KNO₃ (질산칼륨) 7.218g"],
		steps: ["KNO₃ 7.218g + 증류수 = 1,000mL"],
		usage: "필요 시 제조",
		caution: "시약 순도 보정 권장: 칭량값 = 7.218g ÷ 순도 (예: 99% → 7.291g/L)",
		orderSpec: {
			id: "etc-std-tn",
			category: "기타",
			device: "TN 표준용액(100ppm)",
			company: "",
			reagentName: "",
			lastYearAvg: "1L / 6개월",
			manualAvg: "",
			defaultVolume: 1,
		},
	},
	{
		id: "etc-std-tp",
		name: "TP 표준용액 (100 PPM)",
		category: "공통표준",
		manufacturer: "공통",
		equipmentTypes: ["COMMON"],
		ingredients: ["KH₂PO₄ (인산이수소칼륨) 0.439g"],
		steps: ["KH₂PO₄ 0.439g + 증류수 = 1,000mL"],
		usage: "필요 시 제조",
		caution: "시약 순도 보정 권장: 칭량값 = 0.439g ÷ 순도 (예: 99.5% → 0.4415g/L)",
		orderSpec: {
			id: "etc-std-tp",
			category: "기타",
			device: "TP 표준용액(100ppm)",
			company: "",
			reagentName: "",
			lastYearAvg: "1L / 6개월",
			manualAvg: "",
			defaultVolume: 1,
		},
	},
];

const ORDER_CATEGORY_RANK: Record<OrderRowCategory, number> = {
	TOC: 0,
	TP: 1,
	TN: 2,
	Phenol: 3,
	중금속: 4,
	기타: 5,
};

/** 2026년 주문 시트용 전체 규격 행 (카테고리 순서 정렬) */
export const REAGENT_ORDER_SPECS_2026: CatalogOrderSpec[] = REAGENT_CATALOG.filter(
	(item): item is ReagentCatalogItem & { orderSpec: CatalogOrderSpec } =>
		Boolean(item.orderSpec),
)
	.map((item) => item.orderSpec)
	.sort(
		(a, b) =>
			ORDER_CATEGORY_RANK[a.category] - ORDER_CATEGORY_RANK[b.category],
	);

/** 종료('(X)') 장비를 제외한 현재 가동 장비 목록 */
export function getActiveInstruments(station: Pick<Station, "instruments">): string[] {
	return (station.instruments || []).filter((inst) => !inst.endsWith("(X)"));
}

function matchesEquipmentToken(instrument: string, token: string): boolean {
	const eq = instrument.trim().toLowerCase();
	const tk = token.trim().toLowerCase();
	if (!eq || !tk) return false;
	// HATA-4000B가 HATA-4000 구형에 잘못 매칭되지 않도록 구분
	if (tk === "hata-4000" && (eq.includes("hata-4000b") || eq.includes("hata-4000h"))) {
		return false;
	}
	// Robochem TP 구형이 Robochem A4-TP 신형에 잘못 매칭되지 않도록 구분
	if (tk === "robochem tp" && eq.includes("a4-tp")) {
		return false;
	}
	return eq.includes(tk);
}

/**
 * 단일 측정소(stations_master + station_assets)의 가동 장비를 기반으로
 * 해당 측정소에서 사용하는 시약 목록을 추출
 */
export function getCatalogReagentsForStation(
	station: Pick<Station, "name" | "river" | "instruments">,
): ReagentCatalogItem[] {
	const activeInstruments = getActiveInstruments(station);

	return REAGENT_CATALOG.filter((item) => {
		if (item.equipmentTypes.includes("COMMON")) return true;
		return activeInstruments.some((inst) =>
			item.equipmentTypes.some((t) => matchesEquipmentToken(inst, t)),
		);
	});
}

/**
 * 그룹 목록 + DB 측정소 목록을 기반으로 그룹별 사용 시약 rowId(녹색 셀) 자동 계산
 * (공통 표준용액 3종은 PC 공통이므로 녹색 셀 기본 매핑에서는 제외)
 */
export function computeGroupGreenRows(
	groups: StationGroupConfig[],
	stations: Station[],
): Record<string, string[]> {
	const stationByName = new Map(stations.map((s) => [s.name, s]));
	const result: Record<string, string[]> = {};

	for (const group of groups) {
		const rowSet = new Set<string>();
		for (const stName of group.stationNames) {
			const station = stationByName.get(stName);
			if (!station) continue;
			const matched = getCatalogReagentsForStation(station);
			for (const item of matched) {
				if (item.orderSpec && !item.equipmentTypes.includes("COMMON")) {
					rowSet.add(item.orderSpec.id);
				}
			}
		}
		result[group.name] = Array.from(rowSet);
	}

	return result;
}
