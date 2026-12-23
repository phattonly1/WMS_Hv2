// 수질자동측정기기 사용시약 제조법 (2027.01) 기반 데이터 모듈
// 40종 원시약 리스트 + 7개 항목별 제조법 + 측정소 기기 매칭 규칙

import { parseStationArray, type Station } from "@/app/map/stationData";
import type { ReagentCategory, ReagentRowSpec } from "./constants";

export interface StationGroupConfig {
	id?: string;
	year: number;
	name: string;
	stationNames: string[];
	sortOrder: number;
}

export type ManualCategory =
	| "TOC"
	| "TP"
	| "TN"
	| "HM"
	| "Phenol"
	| "생물감시"
	| "STD";

export const MANUAL_CATEGORIES: ManualCategory[] = [
	"TOC",
	"TP",
	"TN",
	"HM",
	"Phenol",
	"생물감시",
	"STD",
];

export interface RawReagent {
	no: number;
	nameKr: string;
	nameEn: string;
	formula: string;
	casNo: string;
	molecularWeight: string;
	purity: string;
	state: "액체" | "고체";
	unit: "mL" | "g";
}

export interface RecipeIngredient {
	/** RawReagent.no 참조 */
	reagentNo: number;
	/** 1배치(batchVolumeL) 제조 시 투입량 (단위는 RawReagent.unit 기준: mL 또는 g) */
	amount: number;
}

export interface ManualRecipe {
	id: string;
	category: ManualCategory;
	number: number;
	title: string;
	manufacturer: string;
	productName: string;
	/** 제조방법 원문 설명 */
	methodText: string;
	/** 1배치 최종 부피 (L) */
	batchVolumeL: number;
	/** 1배치 제조 시 원시약 투입량 목록 */
	ingredients: RecipeIngredient[];
	/** 엑셀 기재 사용기기 원문 */
	deviceText: string;
	/** 보관방법 */
	storage: string;
	/** 기본 월간 용액 소비량 (L/월). null이면 엑셀 미기재 */
	defaultMonthlyL: number | null;
	/**
	 * 기기별 월간 소비량이 다른 경우 모델 키워드별 기본값 오버라이드
	 * (예: HATP-2000 1.4L/월, HATP-4000 2.9L/월)
	 */
	deviceMonthlyOverrides?: { keyword: string; monthlyL: number }[];
	/**
	 * station.instruments 문자열과 매칭할 규칙
	 * - include: 대소문자 무시 부분 일치 (하나라도 일치하면 매칭)
	 * - exclude: 포함 시 제외 (예: HATA-4000B를 구형 HATA-4000에서 제외)
	 */
	matchRules?: {
		include: string[];
		exclude?: string[];
	};
}

export const RAW_REAGENTS: RawReagent[] = [
	{ no: 1, nameKr: "염산", nameEn: "Hydrochloric acid", formula: "HCl", casNo: "7647-01-0", molecularWeight: "36.46", purity: "35%", state: "액체", unit: "mL" },
	{ no: 2, nameKr: "진한 염산", nameEn: "Hydrochloric acid (Concentrated)", formula: "HCl", casNo: "7647-01-0", molecularWeight: "36.46", purity: "36.5~38%", state: "액체", unit: "mL" },
	{ no: 3, nameKr: "황산", nameEn: "Sulfuric acid", formula: "H2SO4", casNo: "7664-93-9", molecularWeight: "98.08", purity: "95%", state: "액체", unit: "mL" },
	{ no: 4, nameKr: "인산", nameEn: "Phosphoric acid", formula: "H3PO4", casNo: "7664-38-2", molecularWeight: "98.00", purity: "85%", state: "액체", unit: "mL" },
	{ no: 5, nameKr: "질산", nameEn: "Nitric acid", formula: "HNO3", casNo: "7697-37-2", molecularWeight: "63.01", purity: "70%", state: "액체", unit: "mL" },
	{ no: 6, nameKr: "빙초산", nameEn: "Glacial acetic acid", formula: "CH3COOH", casNo: "64-19-7", molecularWeight: "60.05", purity: "99.5%↑", state: "액체", unit: "mL" },
	{ no: 7, nameKr: "수산화나트륨", nameEn: "Sodium hydroxide", formula: "NaOH", casNo: "1310-73-2", molecularWeight: "40.00", purity: "96~97%", state: "고체", unit: "g" },
	{ no: 8, nameKr: "수산화칼륨", nameEn: "Potassium hydroxide", formula: "KOH", casNo: "1310-58-3", molecularWeight: "56.11", purity: "85%↑", state: "고체", unit: "g" },
	{ no: 9, nameKr: "암모니아수", nameEn: "Ammonia solution", formula: "NH3", casNo: "1336-21-6", molecularWeight: "17.03", purity: "28%", state: "액체", unit: "mL" },
	{ no: 10, nameKr: "과황산나트륨", nameEn: "Sodium persulfate", formula: "Na2S2O8", casNo: "7775-27-1", molecularWeight: "238.09", purity: "98%", state: "고체", unit: "g" },
	{ no: 11, nameKr: "과황산칼륨", nameEn: "Potassium persulfate", formula: "K2S2O8", casNo: "7727-21-1", molecularWeight: "270.32", purity: "99%", state: "고체", unit: "g" },
	{ no: 12, nameKr: "몰리브덴산암모늄 4수화물", nameEn: "Ammonium heptamolybdate tetrahydrate", formula: "(NH4)6Mo7O24·4H2O", casNo: "12054-85-2", molecularWeight: "1235.86", purity: "99%", state: "고체", unit: "g" },
	{ no: 13, nameKr: "안티모니칼륨주석산염 3수화물", nameEn: "Potassium antimonyl tartrate trihydrate", formula: "C8H4K2O12Sb2·3H2O", casNo: "28300-74-5", molecularWeight: "667.87", purity: "98~103%", state: "고체", unit: "g" },
	{ no: 14, nameKr: "설파민산암모늄", nameEn: "Ammonium sulfamate", formula: "N2H6SO3", casNo: "7773-06-0", molecularWeight: "114.13", purity: "98.5%", state: "고체", unit: "g" },
	{ no: 15, nameKr: "메타중아황산칼륨", nameEn: "Potassium metabisulfite (Potassium disulfite)", formula: "K2S2O5", casNo: "16731-55-8", molecularWeight: "222.33", purity: "95%", state: "고체", unit: "g" },
	{ no: 16, nameKr: "염화암모늄", nameEn: "Ammonium chloride", formula: "NH4Cl", casNo: "12125-02-9", molecularWeight: "53.49", purity: "99%↑", state: "고체", unit: "g" },
	{ no: 17, nameKr: "붕산", nameEn: "Boric acid", formula: "H3BO3", casNo: "10043-35-3", molecularWeight: "61.83", purity: "99.5%↑", state: "고체", unit: "g" },
	{ no: 18, nameKr: "염화칼륨", nameEn: "Potassium chloride", formula: "KCl", casNo: "7447-40-7", molecularWeight: "74.55", purity: "99%↑", state: "고체", unit: "g" },
	{ no: 19, nameKr: "페리시안화칼륨", nameEn: "Potassium ferricyanide", formula: "K3[Fe(CN)6]", casNo: "13746-66-2", molecularWeight: "329.24", purity: "99%↑", state: "고체", unit: "g" },
	{ no: 20, nameKr: "황산마그네슘", nameEn: "Magnesium sulfate", formula: "MgSO4", casNo: "7487-88-9", molecularWeight: "120.37", purity: "99%↑", state: "고체", unit: "g" },
	{ no: 21, nameKr: "황산칼슘 2수화물", nameEn: "Calcium sulfate dihydrate", formula: "CaSO4·2H2O", casNo: "10101-41-4", molecularWeight: "172.17", purity: "98%↑", state: "고체", unit: "g" },
	{ no: 22, nameKr: "탄산수소나트륨", nameEn: "Sodium bicarbonate", formula: "NaHCO3", casNo: "144-55-8", molecularWeight: "84.01", purity: "99%↑", state: "고체", unit: "g" },
	{ no: 23, nameKr: "아스코르빈산", nameEn: "L(+)-Ascorbic acid", formula: "C6H8O6", casNo: "50-81-7", molecularWeight: "176.13", purity: "99~99.6%", state: "고체", unit: "g" },
	{ no: 24, nameKr: "메톨", nameEn: "4-(Methylamino)phenol sulfate (Metol)", formula: "C14H20N2O6S", casNo: "55-55-0", molecularWeight: "344.38", purity: "99%", state: "고체", unit: "g" },
	{ no: 25, nameKr: "구연산 1수화물", nameEn: "Citric acid monohydrate", formula: "C6H8O7·H2O", casNo: "5949-29-1", molecularWeight: "210.14", purity: "99.5%↑", state: "고체", unit: "g" },
	{ no: 26, nameKr: "설파닐아미드", nameEn: "Sulfanilamide", formula: "C6H8N2O2S", casNo: "63-74-1", molecularWeight: "172.20", purity: "99%↑", state: "고체", unit: "g" },
	{ no: 27, nameKr: "나프틸에틸렌디아민 이염산염 (NEDD)", nameEn: "N-(1-Naphthyl)ethylenediamine dihydrochloride", formula: "C12H16Cl2N2", casNo: "1465-25-4", molecularWeight: "259.17", purity: "98%↑", state: "고체", unit: "g" },
	{ no: 28, nameKr: "에탄올", nameEn: "Ethyl alcohol", formula: "C2H5OH", casNo: "64-17-5", molecularWeight: "46.07", purity: "99.9%", state: "액체", unit: "mL" },
	{ no: 29, nameKr: "아세트산나트륨", nameEn: "Sodium acetate", formula: "CH3COONa", casNo: "127-09-3", molecularWeight: "82.03", purity: "99%↑", state: "고체", unit: "g" },
	{ no: 30, nameKr: "4-아미노안티피린", nameEn: "4-Aminoantipyrine", formula: "C11H13N3O", casNo: "83-07-8", molecularWeight: "203.24", purity: "98%↑", state: "고체", unit: "g" },
	{ no: 31, nameKr: "프탈산수소칼륨", nameEn: "Potassium hydrogen phthalate (KHP)", formula: "KHC8H4O4", casNo: "877-24-7", molecularWeight: "204.22", purity: "99.5~100.2%", state: "고체", unit: "g" },
	{ no: 32, nameKr: "질산칼륨", nameEn: "Potassium nitrate", formula: "KNO3", casNo: "7757-79-1", molecularWeight: "101.10", purity: "99%↑", state: "고체", unit: "g" },
	{ no: 33, nameKr: "인산이수소칼륨", nameEn: "Potassium dihydrogen phosphate", formula: "KH2PO4", casNo: "7778-77-0", molecularWeight: "136.09", purity: "99.0%", state: "고체", unit: "g" },
	{ no: 34, nameKr: "페놀", nameEn: "Phenol", formula: "C6H6O", casNo: "108-95-2", molecularWeight: "94.11", purity: "99%↑", state: "고체", unit: "g" },
	{ no: 35, nameKr: "비스무트 표준원액 (AAS용)", nameEn: "Bismuth STD for AAS", formula: "Bi", casNo: "7440-69-9", molecularWeight: "-", purity: "1,000 ppm", state: "액체", unit: "mL" },
	{ no: 36, nameKr: "아연 표준원액 (AAS용)", nameEn: "Zinc STD for AAS", formula: "Zn", casNo: "7440-66-6", molecularWeight: "-", purity: "1,000 ppm", state: "액체", unit: "mL" },
	{ no: 37, nameKr: "카드뮴 표준원액 (AAS용)", nameEn: "Cadmium STD for AAS", formula: "Cd", casNo: "7440-43-9", molecularWeight: "-", purity: "1,000 ppm", state: "액체", unit: "mL" },
	{ no: 38, nameKr: "납 표준원액 (AAS용)", nameEn: "Lead STD for AAS", formula: "Pb", casNo: "7439-92-1", molecularWeight: "-", purity: "1,000 ppm", state: "액체", unit: "mL" },
	{ no: 39, nameKr: "구리 표준원액 (AAS용)", nameEn: "Copper STD for AAS", formula: "Cu", casNo: "7440-50-8", molecularWeight: "-", purity: "1,000 ppm", state: "액체", unit: "mL" },
	{ no: 40, nameKr: "갈륨 표준원액 (AAS용)", nameEn: "Gallium STD for AAS", formula: "Ga", casNo: "7440-55-3", molecularWeight: "-", purity: "1,000 ppm", state: "액체", unit: "mL" },
	{ no: 41, nameKr: "글루코즈", nameEn: "D(+)Glucose", formula: "C6H12O6", casNo: "50-99-7", molecularWeight: "180.16", purity: "98%", state: "고체", unit: "g" },
	{ no: 42, nameKr: "글루타믹산", nameEn: "L-Glutamic acid", formula: "C5H9NO4", casNo: "56-86-0", molecularWeight: "147.13", purity: "99%", state: "고체", unit: "g" },
	{ no: 43, nameKr: "염화나트륨", nameEn: "Sodium chloride", formula: "NaCl", casNo: "7647-14-5", molecularWeight: "58.44", purity: "99%", state: "고체", unit: "g" },
	{ no: 44, nameKr: "티오황산나트륨", nameEn: "Sodium thiosulfate", formula: "Na2S2O3", casNo: "7772-98-7", molecularWeight: "158.11", purity: "95%", state: "고체", unit: "g" },
];

export const RAW_REAGENT_MAP = new Map<number, RawReagent>(
	RAW_REAGENTS.map((r) => [r.no, r]),
);

export const MANUAL_RECIPES: ManualRecipe[] = [
	// ======================== TOC (6종) ========================
	{
		id: "toc-1",
		category: "TOC",
		number: 1,
		title: "[Shimadzu] 염산",
		manufacturer: "Shimadzu",
		productName: "염산 용액",
		methodText: "염산 830mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 1, amount: 830 }],
		deviceText: "TOC-4110, 4200 (0.7L/월)",
		storage: "상온",
		defaultMonthlyL: 0.7,
		matchRules: { include: ["TOC-4110", "TOC-4200", "4110", "4200"] },
	},
	{
		id: "toc-2",
		category: "TOC",
		number: 2,
		title: "[HSKorea] 과황산나트륨(구형)",
		manufacturer: "HSKorea",
		productName: "과황산나트륨 용액",
		methodText: "과황산나트륨 1,190g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 10, amount: 1190 }],
		deviceText: "HATA-4000 (3.7L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 3.7,
		matchRules: { include: ["HATA-4000"], exclude: ["HATA-4000B", "HATA-4000H"] },
	},
	{
		id: "toc-3",
		category: "TOC",
		number: 3,
		title: "[HSKorea] 과황산나트륨(신형)",
		manufacturer: "HSKorea",
		productName: "과황산나트륨 용액",
		methodText: "과황산나트륨 595g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 10, amount: 595 }],
		deviceText: "HATA-4000B, HATA-4000H (1.5L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 1.5,
		matchRules: { include: ["HATA-4000B", "HATA-4000H"] },
	},
	{
		id: "toc-4",
		category: "TOC",
		number: 4,
		title: "[HSKorea] 인산",
		manufacturer: "HSKorea",
		productName: "인산 용액",
		methodText: "인산 588mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 4, amount: 588 }],
		deviceText: "HATA 시리즈(4000, 4000B, 4000H) (5.4L/월)",
		storage: "상온",
		defaultMonthlyL: 5.4,
		matchRules: { include: ["HATA-4000"] },
	},
	{
		id: "toc-5",
		category: "TOC",
		number: 5,
		title: "[BL Process] 과황산나트륨",
		manufacturer: "BL Process",
		productName: "과황산나트륨 용액",
		methodText: "과황산나트륨 1,190g + 수산화나트륨 50g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 10, amount: 1190 },
			{ reagentNo: 7, amount: 50 },
		],
		deviceText: "Star TOCk, MoniLyzer TOC-2040 (1.4L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 1.4,
		matchRules: { include: ["Star TOCk", "MoniLyzer TOC-2040"] },
	},
	{
		id: "toc-6",
		category: "TOC",
		number: 6,
		title: "[BL Process] 인산",
		manufacturer: "BL Process",
		productName: "인산 용액",
		methodText: "인산 175mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 4, amount: 175 }],
		deviceText: "Star TOCk, MoniLyzer TOC-2040 (1.4L/월)",
		storage: "상온",
		defaultMonthlyL: 1.4,
		matchRules: { include: ["Star TOCk", "MoniLyzer TOC-2040"] },
	},

	// ======================== TP (18종) ========================
	{
		id: "tp-1",
		category: "TP",
		number: 1,
		title: "[백년기술] 과황산칼륨",
		manufacturer: "백년기술",
		productName: "과황산칼륨 용액",
		methodText: "과황산칼륨 200g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 11, amount: 200 }],
		deviceText: "Robochem 시리즈(TP, A4-TP, TP-2002) (1.17L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 1.17,
		matchRules: { include: ["Robochem TP", "Robochem A4-TP", "Robochem TP-2002"] },
	},
	{
		id: "tp-2",
		category: "TP",
		number: 2,
		title: "[백년기술] 아스코르빈산(구형)",
		manufacturer: "백년기술",
		productName: "아스코르빈산 용액",
		methodText: "아스코르빈산 1,000g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 23, amount: 1000 }],
		deviceText: "Robochem TP (0.73L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 0.73,
		matchRules: { include: ["Robochem TP"], exclude: ["A4-TP", "Robochem TP-2002"] },
	},
	{
		id: "tp-3",
		category: "TP",
		number: 3,
		title: "[백년기술] 아스코르빈산(신형)",
		manufacturer: "백년기술",
		productName: "아스코르빈산 용액",
		methodText: "아스코르빈산 250g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 23, amount: 250 }],
		deviceText: "Robochem 신형(A4-TP, TP-2002) (0.73L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 0.73,
		matchRules: { include: ["Robochem A4-TP", "Robochem TP-2002"] },
	},
	{
		id: "tp-4",
		category: "TP",
		number: 4,
		title: "[백년기술] 몰리브덴산 혼합용액(구형)",
		manufacturer: "백년기술",
		productName: "몰리브덴산 혼합용액",
		methodText:
			"① 황산 250mL + 증류수 = 1L (모액 1)\n② 몰리브덴산암모늄 4수화물 100g + 증류수 = 1L (모액 2)\n③ 안티모니칼륨주석산염 3수화물 25g + 증류수 = 1L (모액 3)\n④ 모액(1) 350mL + 모액(2) 125mL + 모액(3) 20mL = 495mL",
		batchVolumeL: 0.495,
		ingredients: [
			{ reagentNo: 3, amount: 87.5 },
			{ reagentNo: 12, amount: 12.5 },
			{ reagentNo: 13, amount: 0.5 },
		],
		deviceText: "Robochem TP (0.4L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 0.4,
		matchRules: { include: ["Robochem TP"], exclude: ["A4-TP", "Robochem TP-2002"] },
	},
	{
		id: "tp-5",
		category: "TP",
		number: 5,
		title: "[백년기술] 몰리브덴산 혼합용액(신형)",
		manufacturer: "백년기술",
		productName: "몰리브덴산 혼합용액",
		methodText:
			"① 몰리브덴산암모늄 4수화물 25g + 증류수 = 250mL (모액 1)\n② 안티모니칼륨주석산염 3수화물 2.5g + 증류수 = 100mL (모액 2)\n③ 황산 184mL + 모액(1) 250mL + 모액(2) 40mL + 증류수 = 2L",
		batchVolumeL: 2,
		ingredients: [
			{ reagentNo: 12, amount: 25 },
			{ reagentNo: 13, amount: 1 },
			{ reagentNo: 3, amount: 184 },
		],
		deviceText: "Robochem 신형(A4-TP, TP-2002) (0.4L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 0.4,
		matchRules: { include: ["Robochem A4-TP", "Robochem TP-2002"] },
	},
	{
		id: "tp-6",
		category: "TP",
		number: 6,
		title: "[백년기술] 수산화나트륨",
		manufacturer: "백년기술",
		productName: "수산화나트륨 용액",
		methodText: "수산화나트륨 100g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 7, amount: 100 }],
		deviceText: "Robochem 시리즈(TP, A4-TP, TP-2002) (0.7L/월)",
		storage: "상온",
		defaultMonthlyL: 0.7,
		matchRules: { include: ["Robochem TP", "Robochem A4-TP", "Robochem TP-2002"] },
	},
	{
		id: "tp-7",
		category: "TP",
		number: 7,
		title: "[HSKorea] 과황산칼륨",
		manufacturer: "HSKorea",
		productName: "과황산칼륨 용액",
		methodText: "과황산칼륨 200g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 11, amount: 200 }],
		deviceText: "HATP-2000, HATP-4000 (HATP-2000 7.2L/월, HATP-4000 2.88L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 2.88,
		deviceMonthlyOverrides: [
			{ keyword: "HATP-2000", monthlyL: 7.2 },
			{ keyword: "HATP-4000", monthlyL: 2.88 },
		],
		matchRules: { include: ["HATP-2000", "HATP-4000"] },
	},
	{
		id: "tp-8",
		category: "TP",
		number: 8,
		title: "[HSKorea] 아스코르빈산",
		manufacturer: "HSKorea",
		productName: "아스코르빈산 용액",
		methodText: "아스코르빈산 72g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 23, amount: 72 }],
		deviceText: "HATP-2000, HATP-4000 (HATP-2000 2.88L/월, HATP-4000 1.44L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 1.44,
		deviceMonthlyOverrides: [
			{ keyword: "HATP-2000", monthlyL: 2.88 },
			{ keyword: "HATP-4000", monthlyL: 1.44 },
		],
		matchRules: { include: ["HATP-2000", "HATP-4000"] },
	},
	{
		id: "tp-9",
		category: "TP",
		number: 9,
		title: "[HSKorea] 몰리브덴산 혼합용액(구형)",
		manufacturer: "HSKorea",
		productName: "몰리브덴산 혼합용액",
		methodText:
			"몰리브덴산암모늄 4수화물 60g + 안티모니칼륨주석산염 3수화물 2.4g + 설파민산암모늄 50g + 황산 825mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 12, amount: 60 },
			{ reagentNo: 13, amount: 2.4 },
			{ reagentNo: 14, amount: 50 },
			{ reagentNo: 3, amount: 825 },
		],
		deviceText: "HATP-2000 (1.4L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 1.4,
		matchRules: { include: ["HATP-2000"] },
	},
	{
		id: "tp-10",
		category: "TP",
		number: 10,
		title: "[HSKorea] 몰리브덴산 혼합용액(신형)",
		manufacturer: "HSKorea",
		productName: "몰리브덴산 혼합용액",
		methodText:
			"몰리브덴산암모늄 4수화물 60g + 안티모니칼륨주석산염 3수화물 2.4g + 설파민산암모늄 50g + 황산 602mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 12, amount: 60 },
			{ reagentNo: 13, amount: 2.4 },
			{ reagentNo: 14, amount: 50 },
			{ reagentNo: 3, amount: 602 },
		],
		deviceText: "HATP-4000 (2.9L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 2.9,
		matchRules: { include: ["HATP-4000"] },
	},
	{
		id: "tp-11",
		category: "TP",
		number: 11,
		title: "[BL Process] 과황산칼륨",
		manufacturer: "BL Process",
		productName: "과황산칼륨 용액",
		methodText: "과황산칼륨 200g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 11, amount: 200 }],
		deviceText: "MoniLyzer TP-1010 (2.3L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 2.3,
		matchRules: { include: ["MoniLyzer TP-1010"] },
	},
	{
		id: "tp-12",
		category: "TP",
		number: 12,
		title: "[BL Process] 황산",
		manufacturer: "BL Process",
		productName: "황산 용액",
		methodText: "황산 300mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 3, amount: 300 }],
		deviceText: "MoniLyzer TP-1010 (2.3L/월)",
		storage: "상온",
		defaultMonthlyL: 2.3,
		matchRules: { include: ["MoniLyzer TP-1010"] },
	},
	{
		id: "tp-13",
		category: "TP",
		number: 13,
		title: "[BL Process] 리덕션 용액",
		manufacturer: "BL Process",
		productName: "리덕션 용액",
		methodText: "메톨 100g + 메타중아황산칼륨 400g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 24, amount: 100 },
			{ reagentNo: 15, amount: 400 },
		],
		deviceText: "MoniLyzer TP-1010 (0.9L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 0.9,
		matchRules: { include: ["MoniLyzer TP-1010"] },
	},
	{
		id: "tp-14",
		category: "TP",
		number: 14,
		title: "[BL Process] 몰리브덴산 용액",
		manufacturer: "BL Process",
		productName: "몰리브덴산 용액",
		methodText: "몰리브덴산암모늄 4수화물 175g + 구연산 1수화물 100g + 황산 275mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 12, amount: 175 },
			{ reagentNo: 25, amount: 100 },
			{ reagentNo: 3, amount: 275 },
		],
		deviceText: "MoniLyzer TP-1010 (0.9L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 0.9,
		matchRules: { include: ["MoniLyzer TP-1010"] },
	},
	{
		id: "tp-15",
		category: "TP",
		number: 15,
		title: "[동문이엔티] 과황산칼륨",
		manufacturer: "동문이엔티",
		productName: "과황산칼륨 용액",
		methodText: "과황산칼륨 200g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 11, amount: 200 }],
		deviceText: "ECOWATCH 3400 (1.15L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 1.15,
		matchRules: { include: ["ECOWATCH 3400"] },
	},
	{
		id: "tp-16",
		category: "TP",
		number: 16,
		title: "[동문이엔티] 몰리브덴산 혼합용액",
		manufacturer: "동문이엔티",
		productName: "몰리브덴산 혼합용액",
		methodText:
			"몰리브덴산암모늄 4수화물 90g + 안티모니칼륨주석산염 3수화물 3.6g + 설파민산암모늄 75g + 황산 290mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 12, amount: 90 },
			{ reagentNo: 13, amount: 3.6 },
			{ reagentNo: 14, amount: 75 },
			{ reagentNo: 3, amount: 290 },
		],
		deviceText: "ECOWATCH 3400 (1.15L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 1.15,
		matchRules: { include: ["ECOWATCH 3400"] },
	},
	{
		id: "tp-17",
		category: "TP",
		number: 17,
		title: "[동문이엔티] 아스코르빈산",
		manufacturer: "동문이엔티",
		productName: "아스코르빈산 용액",
		methodText: "아스코르빈산 540g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 23, amount: 540 }],
		deviceText: "ECOWATCH 3400 (1.15L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 1.15,
		matchRules: { include: ["ECOWATCH 3400"] },
	},
	{
		id: "tp-18",
		category: "TP",
		number: 18,
		title: "[동문이엔티] 황산",
		manufacturer: "동문이엔티",
		productName: "황산 용액",
		methodText: "황산 290mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 3, amount: 290 }],
		deviceText: "ECOWATCH 3400 (1.15L/월)",
		storage: "상온",
		defaultMonthlyL: 1.15,
		matchRules: { include: ["ECOWATCH 3400"] },
	},

	// ======================== TN (11종) ========================
	{
		id: "tn-1",
		category: "TN",
		number: 1,
		title: "[백년기술] 알칼리 과황산칼륨",
		manufacturer: "백년기술",
		productName: "알칼리 과황산칼륨 용액",
		methodText: "과황산칼륨 150g + 수산화나트륨 200g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 11, amount: 150 },
			{ reagentNo: 7, amount: 200 },
		],
		deviceText: "Robochem 시리즈(A2-TN, TN-2060) (1.5L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 1.5,
		matchRules: { include: ["Robochem A2-TN", "Robochem A4-TN", "Robochem TN-2060"] },
	},
	{
		id: "tn-2",
		category: "TN",
		number: 2,
		title: "[백년기술] 염산용액",
		manufacturer: "백년기술",
		productName: "염산 용액(1+16)",
		methodText: "염산 120mL + 증류수 1,920mL = 2,040mL",
		batchVolumeL: 2.04,
		ingredients: [{ reagentNo: 1, amount: 120 }],
		deviceText: "Robochem 시리즈(A2-TN, TN-2060) (2.9L/월)",
		storage: "상온",
		defaultMonthlyL: 2.9,
		matchRules: { include: ["Robochem A2-TN", "Robochem A4-TN", "Robochem TN-2060"] },
	},
	{
		id: "tn-3",
		category: "TN",
		number: 3,
		title: "[HSKorea] 알칼리 과황산칼륨",
		manufacturer: "HSKorea",
		productName: "알칼리 과황산칼륨 용액",
		methodText: "과황산칼륨 150g + 수산화나트륨 200g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 11, amount: 150 },
			{ reagentNo: 7, amount: 200 },
		],
		deviceText: "HATN-2000, HATN-4000 (HATN-2000 3.6L/월, HATN-4000 2.2L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 2.2,
		deviceMonthlyOverrides: [
			{ keyword: "HATN-2000", monthlyL: 3.6 },
			{ keyword: "HATN-4000", monthlyL: 2.2 },
		],
		matchRules: { include: ["HATN-2000", "HATN-4000"] },
	},
	{
		id: "tn-4",
		category: "TN",
		number: 4,
		title: "[HSKorea] 염산용액",
		manufacturer: "HSKorea",
		productName: "염산 용액(1+9)",
		methodText: "염산 500mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 1, amount: 500 }],
		deviceText: "HATN-2000, HATN-4000 (HATN-2000 6.5L/월, HATN-4000 2.9L/월)",
		storage: "상온",
		defaultMonthlyL: 2.9,
		deviceMonthlyOverrides: [
			{ keyword: "HATN-2000", monthlyL: 6.5 },
			{ keyword: "HATN-4000", monthlyL: 2.9 },
		],
		matchRules: { include: ["HATN-2000", "HATN-4000"] },
	},
	{
		id: "tn-5",
		category: "TN",
		number: 5,
		title: "[BL Process] 과황산칼륨 용액",
		manufacturer: "BL Process",
		productName: "과황산칼륨 용액",
		methodText: "과황산칼륨 200g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 11, amount: 200 }],
		deviceText: "MoniLyzer TN(Cd)-1100 (10.5L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 10.5,
		matchRules: { include: ["MoniLyzer TN(Cd)-1100"] },
	},
	{
		id: "tn-6",
		category: "TN",
		number: 6,
		title: "[BL Process] 완충 용액",
		manufacturer: "BL Process",
		productName: "완충 용액",
		methodText: "염화암모늄 750g + 암모니아수 134.4mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 16, amount: 750 },
			{ reagentNo: 9, amount: 134.4 },
		],
		deviceText: "MoniLyzer TN(Cd)-1100 (7.6L/월)",
		storage: "냉장",
		defaultMonthlyL: 7.6,
		matchRules: { include: ["MoniLyzer TN(Cd)-1100"] },
	},
	{
		id: "tn-7",
		category: "TN",
		number: 7,
		title: "[BL Process] NEDD 용액",
		manufacturer: "BL Process",
		productName: "NEDD 용액",
		methodText: "인산 600mL + 설파닐아미드 200g + 염산 25mL + 나프틸에틸렌디아민 이염산염 7.5g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 4, amount: 600 },
			{ reagentNo: 26, amount: 200 },
			{ reagentNo: 1, amount: 25 },
			{ reagentNo: 27, amount: 7.5 },
		],
		deviceText: "MoniLyzer TN(Cd)-1100 (4.0L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 4.0,
		matchRules: { include: ["MoniLyzer TN(Cd)-1100"] },
	},
	{
		id: "tn-8",
		category: "TN",
		number: 8,
		title: "[BL Process] 분해완충 용액",
		manufacturer: "BL Process",
		productName: "분해완충 용액",
		methodText: "수산화나트륨 60g + 붕산 120g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 7, amount: 60 },
			{ reagentNo: 17, amount: 120 },
		],
		deviceText: "MoniLyzer TN(Cd)-1100 (6.6L/월)",
		storage: "상온",
		defaultMonthlyL: 6.6,
		matchRules: { include: ["MoniLyzer TN(Cd)-1100"] },
	},
	{
		id: "tn-9",
		category: "TN",
		number: 9,
		title: "[BL Process] 클리닝 용액",
		manufacturer: "BL Process",
		productName: "클리닝 용액",
		methodText: "에탄올(99.9%) 1,250mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 28, amount: 1250 }],
		deviceText: "MoniLyzer TN(Cd)-1100 (12.2L/월)",
		storage: "상온",
		defaultMonthlyL: 12.2,
		matchRules: { include: ["MoniLyzer TN(Cd)-1100"] },
	},
	{
		id: "tn-10",
		category: "TN",
		number: 10,
		title: "[동문이엔티] 알칼리 과황산칼륨",
		manufacturer: "동문이엔티",
		productName: "알칼리 과황산칼륨 용액",
		methodText: "과황산칼륨 150g + 수산화나트륨 200g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 11, amount: 150 },
			{ reagentNo: 7, amount: 200 },
		],
		deviceText: "ECOWATCH 3300 (0.4L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 0.4,
		matchRules: { include: ["ECOWATCH 3300"] },
	},
	{
		id: "tn-11",
		category: "TN",
		number: 11,
		title: "[동문이엔티] 염산용액",
		manufacturer: "동문이엔티",
		productName: "염산 용액(2.2+16)",
		methodText: "진한 염산 55mL + 증류수 400mL = 455mL",
		batchVolumeL: 0.455,
		ingredients: [{ reagentNo: 2, amount: 55 }],
		deviceText: "ECOWATCH 3300 (0.81L/월)",
		storage: "상온",
		defaultMonthlyL: 0.81,
		matchRules: { include: ["ECOWATCH 3300"] },
	},

	// ======================== HM (6종) ========================
	{
		id: "hm-1",
		category: "HM",
		number: 1,
		title: "[BL Process] Bi Coplate Electrolyte",
		manufacturer: "BL Process",
		productName: "비스무트 전해질",
		methodText: "아세트산나트륨 82g + 빙초산 60mL + 비스무트 표준원액 5mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 29, amount: 82 },
			{ reagentNo: 6, amount: 60 },
			{ reagentNo: 35, amount: 5 },
		],
		deviceText: "OVA-7100 (10.3L/월)",
		storage: "상온",
		defaultMonthlyL: 10.3,
		matchRules: { include: ["OVA-7100"] },
	},
	{
		id: "hm-2",
		category: "HM",
		number: 2,
		title: "[BL Process] Bi Plating Solution (100 ppm Bi in 0.1M HNO3)",
		manufacturer: "BL Process",
		productName: "비스무트 도금액",
		methodText: "비스무트 표준원액 500mL + 질산 31.7mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 35, amount: 500 },
			{ reagentNo: 5, amount: 31.7 },
		],
		deviceText: "OVA-7100",
		storage: "상온(암실)",
		defaultMonthlyL: null,
		matchRules: { include: ["OVA-7100"] },
	},
	{
		id: "hm-3",
		category: "HM",
		number: 3,
		title: "[BL Process] Zn 5 ppm + Cd & Pb 0.1 ppm in 0.1M HNO3 (Standard 1)",
		manufacturer: "BL Process",
		productName: "중금속 표준용액 1",
		methodText: "아연 표준원액 5mL + 카드뮴 표준원액 0.1mL + 납 표준원액 0.1mL + 질산 6.34mL + 증류수 = 1L",
		batchVolumeL: 1,
		ingredients: [
			{ reagentNo: 36, amount: 5 },
			{ reagentNo: 37, amount: 0.1 },
			{ reagentNo: 38, amount: 0.1 },
			{ reagentNo: 5, amount: 6.34 },
		],
		deviceText: "OVA-7100 (0.5L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 0.5,
		matchRules: { include: ["OVA-7100"] },
	},
	{
		id: "hm-4",
		category: "HM",
		number: 4,
		title: "[BL Process] Cu 0.1 ppm in 0.1M HNO3 (Standard 2)",
		manufacturer: "BL Process",
		productName: "중금속 표준용액 2",
		methodText: "구리 표준원액 0.1mL + 질산 6.34mL + 증류수 = 1L",
		batchVolumeL: 1,
		ingredients: [
			{ reagentNo: 39, amount: 0.1 },
			{ reagentNo: 5, amount: 6.34 },
		],
		deviceText: "OVA-7100 (0.5L/월)",
		storage: "상온(암실)",
		defaultMonthlyL: 0.5,
		matchRules: { include: ["OVA-7100"] },
	},
	{
		id: "hm-5",
		category: "HM",
		number: 5,
		title: "[BL Process] Acid (0.05M HCl)",
		manufacturer: "BL Process",
		productName: "염산 용액",
		methodText: "염산 21.5mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 1, amount: 21.5 }],
		deviceText: "OVA-7100",
		storage: "상온",
		defaultMonthlyL: null,
		matchRules: { include: ["OVA-7100"] },
	},
	{
		id: "hm-6",
		category: "HM",
		number: 6,
		title: "[BL Process] 5 ppm Ga in 0.1M HNO3",
		manufacturer: "BL Process",
		productName: "갈륨 용액",
		methodText: "갈륨 표준원액 5mL + 질산 6.34mL + 증류수 = 1L",
		batchVolumeL: 1,
		ingredients: [
			{ reagentNo: 40, amount: 5 },
			{ reagentNo: 5, amount: 6.34 },
		],
		deviceText: "OVA-7100",
		storage: "상온(암실)",
		defaultMonthlyL: null,
		matchRules: { include: ["OVA-7100"] },
	},

	// ======================== Phenol (3종) ========================
	{
		id: "phenol-1",
		category: "Phenol",
		number: 1,
		title: "[BL Process] 4-Aminoantipyrine Solution",
		manufacturer: "BL Process",
		productName: "4-아미노안티피린 용액",
		methodText: "4-아미노안티피린 14g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 30, amount: 14 }],
		deviceText: "MoniLyzer-Phenol (1.3L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 1.3,
		matchRules: { include: ["MoniLyzer-Phenol"] },
	},
	{
		id: "phenol-2",
		category: "Phenol",
		number: 2,
		title: "[BL Process] Buffer Solution",
		manufacturer: "BL Process",
		productName: "완충 용액",
		methodText: "염화칼륨 107.5g + 수산화칼륨 55.5g + 붕산 64.5g + 페리시안화칼륨 43g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 18, amount: 107.5 },
			{ reagentNo: 8, amount: 55.5 },
			{ reagentNo: 17, amount: 64.5 },
			{ reagentNo: 19, amount: 43 },
		],
		deviceText: "MoniLyzer-Phenol (1.3L/월)",
		storage: "냉장(암실)",
		defaultMonthlyL: 1.3,
		matchRules: { include: ["MoniLyzer-Phenol"] },
	},
	{
		id: "phenol-3",
		category: "Phenol",
		number: 3,
		title: "[BL Process] Acid solution",
		manufacturer: "BL Process",
		productName: "염산 용액",
		methodText: "염산 50mL + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [{ reagentNo: 1, amount: 50 }],
		deviceText: "MoniLyzer-Phenol (10.9L/월)",
		storage: "상온",
		defaultMonthlyL: 10.9,
		matchRules: { include: ["MoniLyzer-Phenol"] },
	},

	// ======================== 생물감시 (3종) ========================
	{
		id: "bio-1",
		category: "생물감시",
		number: 1,
		title: "[HSKorea] 물벼룩 배양액",
		manufacturer: "HSKorea",
		productName: "배양액",
		methodText: "염화칼륨 80mg + 황산마그네슘 1.2g + 황산칼슘 2수화물 1.2g + 탄산수소나트륨 1.92g + 증류수 = 10L",
		batchVolumeL: 10,
		ingredients: [
			{ reagentNo: 18, amount: 0.08 },
			{ reagentNo: 20, amount: 1.2 },
			{ reagentNo: 21, amount: 1.2 },
			{ reagentNo: 22, amount: 1.92 },
		],
		deviceText: "물벼룩 생물감시장치 (10L/월)",
		storage: "상온",
		defaultMonthlyL: 10,
		matchRules: { include: ["Daphnia", "DaphTOX"] },
	},
	{
		id: "bio-2",
		category: "생물감시",
		number: 2,
		title: "[HSKorea] 미생물 배양액",
		manufacturer: "HSKorea",
		productName: "배양액",
		methodText: "글루코즈 2g + 글루타믹산 2g + 수산화나트륨 0.544g + 증류수 = 20L",
		batchVolumeL: 20,
		ingredients: [
			{ reagentNo: 41, amount: 2 },
			{ reagentNo: 42, amount: 2 },
			{ reagentNo: 7, amount: 0.544 },
		],
		deviceText: "미생물 생물감시장치 (52L/월)",
		storage: "상온",
		defaultMonthlyL: 52,
		matchRules: { include: ["HATOX"] },
	},
	{
		id: "bio-3",
		category: "생물감시",
		number: 3,
		title: "[동문이엔티] 염화나트륨 용액",
		manufacturer: "동문이엔티",
		productName: "소금물 용액",
		methodText: "NaCl 1kg + 티오황산나트륨 0.015g + 증류수 = 5L",
		batchVolumeL: 5,
		ingredients: [
			{ reagentNo: 43, amount: 1000 },
			{ reagentNo: 44, amount: 0.015 },
		],
		deviceText: "발광박테리아 생물감시장치 (6.5L/월)",
		storage: "상온",
		defaultMonthlyL: 6.5,
		matchRules: { include: ["iTOX"] },
	},

	// ======================== STD (4종) ========================
	{
		id: "std-1",
		category: "STD",
		number: 1,
		title: "TOC 1,000 ppm",
		manufacturer: "공통",
		productName: "TOC 1,000 ppm 표준용액",
		methodText: "프탈산수소칼륨 4.25g + 증류수 = 2L",
		batchVolumeL: 2,
		ingredients: [{ reagentNo: 31, amount: 4.25 }],
		deviceText: "",
		storage: "냉장(암실)",
		defaultMonthlyL: null,
	},
	{
		id: "std-2",
		category: "STD",
		number: 2,
		title: "TN 1,000 ppm",
		manufacturer: "공통",
		productName: "TN 1,000 ppm 표준용액",
		methodText: "질산칼륨 7.218g + 증류수 = 1L",
		batchVolumeL: 1,
		ingredients: [{ reagentNo: 32, amount: 7.218 }],
		deviceText: "",
		storage: "냉장(암실)",
		defaultMonthlyL: null,
	},
	{
		id: "std-3",
		category: "STD",
		number: 3,
		title: "TP 100 ppm",
		manufacturer: "공통",
		productName: "TP 100 ppm 표준용액",
		methodText: "인산이수소칼륨 0.439g + 증류수 = 1L",
		batchVolumeL: 1,
		ingredients: [{ reagentNo: 33, amount: 0.439 }],
		deviceText: "",
		storage: "냉장(암실)",
		defaultMonthlyL: null,
	},
	{
		id: "std-4",
		category: "STD",
		number: 4,
		title: "Phenol 1,000 ppm",
		manufacturer: "공통",
		productName: "페놀 1,000 ppm 표준용액",
		methodText: "인산 40mL + 페놀 1.01g + 증류수 = 1L",
		batchVolumeL: 1,
		ingredients: [
			{ reagentNo: 4, amount: 40 },
			{ reagentNo: 34, amount: 1.01 },
		],
		deviceText: "",
		storage: "냉장(암실)",
		defaultMonthlyL: null,
	},
];

/**
 * 측정소 보유 기기 목록(instruments)과 레시피를 매칭하여
 * 해당 측정소에서 사용하는 레시피 및 월간 소비량(L/월) 목록을 반환
 */
export function matchStationRecipes(
	instruments: string[],
	customMonthlyL: Record<string, number>,
): {
	recipe: ManualRecipe;
	matchedInstrument: string;
	monthlyL: number | null;
}[] {
	const activeInsts = instruments
		.map((s) => (typeof s === "string" ? s.trim() : ""))
		.filter((s) => s && s !== "-" && s !== "확인필요" && !s.endsWith("(X)") && !s.endsWith("(x)"));

	const results: {
		recipe: ManualRecipe;
		matchedInstrument: string;
		monthlyL: number | null;
	}[] = [];

	for (const recipe of MANUAL_RECIPES) {
		if (!recipe.matchRules) continue;
		const { include, exclude } = recipe.matchRules;

		const matched = activeInsts.find((inst) => {
			const upper = inst.toUpperCase();
			const isIncluded = include.some((kw) => upper.includes(kw.toUpperCase()));
			if (!isIncluded) return false;
			if (exclude?.some((kw) => upper.includes(kw.toUpperCase()))) return false;
			return true;
		});

		if (!matched) continue;

		// 월간 소비량 결정: 사용자 커스텀 값 > 기기별 오버라이드 > 레시피 기본값
		let monthlyL: number | null = recipe.defaultMonthlyL;
		if (recipe.deviceMonthlyOverrides) {
			const upperMatched = matched.toUpperCase();
			const ov = recipe.deviceMonthlyOverrides.find((o) =>
				upperMatched.includes(o.keyword.toUpperCase()),
			);
			if (ov) monthlyL = ov.monthlyL;
		}
		const customVal = customMonthlyL[recipe.id];
		if (customVal !== undefined) {
			monthlyL = customVal;
		}

		results.push({ recipe, matchedInstrument: matched, monthlyL });
	}

	return results;
}

const MANUAL_TO_ORDER_CATEGORY: Record<ManualCategory, ReagentCategory> = {
	TOC: "TOC",
	TP: "TP",
	TN: "TN",
	Phenol: "Phenol",
	HM: "중금속",
	생물감시: "기타",
	STD: "기타",
};

const ORDER_CATEGORY_RANK: Record<ReagentCategory, number> = {
	TOC: 0,
	TP: 1,
	TN: 2,
	Phenol: 3,
	중금속: 4,
	기타: 5,
};

/** MANUAL_RECIPES 기반 주문 시트용 행 스펙 목록 */
export const MANUAL_ORDER_SPECS: ReagentRowSpec[] = MANUAL_RECIPES.map(
	(recipe): ReagentRowSpec => {
		const category = MANUAL_TO_ORDER_CATEGORY[recipe.category];
		const device = recipe.deviceText
			.replace(/\s*\([^)]*L\/월[^)]*\)/g, "")
			.replace(/\s*생물감시장치/g, "")
			.trim();
		const reagentName =
			recipe.category === "Phenol" || recipe.category === "HM"
				? recipe.productName
				: recipe.title.replace(/^\[[^\]]+\]\s*/, "").trim();
		const defaultVolume =
			recipe.batchVolumeL >= 10
				? 10
				: recipe.batchVolumeL >= 5
					? 5
					: recipe.batchVolumeL >= 2
						? 2
						: 1;
		const manualAvg = recipe.deviceMonthlyOverrides
			? recipe.deviceMonthlyOverrides
					.map((o) => `${o.keyword.replace(/^HA[A-Z]+-/, "")}: ${o.monthlyL}`)
					.join(" / ")
			: recipe.defaultMonthlyL != null
				? String(recipe.defaultMonthlyL)
				: "";
		return {
			id: recipe.id,
			category,
			device,
			company: recipe.manufacturer,
			reagentName,
			lastYearAvg: "",
			manualAvg,
			defaultVolume,
		};
	},
).sort((a, b) => ORDER_CATEGORY_RANK[a.category] - ORDER_CATEGORY_RANK[b.category]);

/**
 * 그룹 목록 + DB 측정소 목록을 기반으로 그룹별 사용 시약 rowId(녹색 셀) 자동 계산
 * (reagentManual.ts의 matchStationRecipes 규칙을 그대로 사용)
 */
export function computeGroupGreenRows(
	groups: StationGroupConfig[],
	stations: Station[],
): Record<string, string[]> {
	const normalizeName = (name: string) =>
		name.replace(/\s+/g, "").replace(/측정소|국가망|소규모/g, "");
	const findStation = (stName: string): Station | undefined => {
		const exact = stations.find((s) => s.name === stName);
		if (exact) return exact;
		const target = normalizeName(stName);
		return stations.find((s) => {
			const norm = normalizeName(s.name);
			return norm === target || norm.includes(target) || target.includes(norm);
		});
	};

	const result: Record<string, string[]> = {};
	for (const group of groups) {
		const rowSet = new Set<string>();
		for (const stName of group.stationNames) {
			const station = findStation(stName);
			if (!station) continue;
			const insts = parseStationArray<string>(station.instruments);
			const matched = matchStationRecipes(insts, {});
			for (const { recipe } of matched) {
				if (recipe.category !== "STD" && recipe.category !== "생물감시") {
					rowSet.add(recipe.id);
				}
			}
		}
		result[group.name] = Array.from(rowSet);
	}

	return result;
}
