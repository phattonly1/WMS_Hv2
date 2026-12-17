// 측정소 타입 및 설정 (클라이언트용)
// 데이터는 Supabase에서 가져옴 (actions.ts 참조)

import {
	AlertTriangle,
	Droplets,
	type LucideIcon,
	Mountain,
	Waves,
} from "lucide-react";

export type RiverType = "han" | "bukhan" | "namhan" | "imjin" | "pyeongtaek";
export type StationType = "station" | "small" | "poi";
export type Equipment = {
	item: string;
	manufacturer: string;
	model: string;
	details?: any;
};

export type WaterChipMode =
	| "default"
	| "none"
	| "wtrtp"
	| "wqi"
	| "ph"
	| "doc"
	| "ec"
	| "toc"
	| "tp"
	| "tn"
	| "tur"
	| "chla";

export interface MapFilters {
	station: boolean;
	small: boolean;
	poi: boolean;
	waterChip: WaterChipMode; // 실시간 수질 마커 칩 단일 표시 항목
	rivers: Record<RiverType, boolean>;
	highlightedRiver?: RiverType | null; // 특정 수계 강조 (굵기 & 채도 극대화)
}

// 측정소 마스터 타입 (stations_master)
export interface StationMaster {
	id: string;
	station_id: string;
	name: string;
	type: "station" | "small";
	river: RiverType;
	office: string;
	lat: number;
	lng: number;
	address?: string;
	facility_type?: string;
	install_date?: string;
	description?: string;
	thresholds?: Record<string, { min?: number; max?: number; unit?: string }>;
	photo_url?: string;
	status: "현재" | "종료";
	change_reason?: string;
	created_at?: string;
}

// 기기/자산 제원 타입 (station_assets)
// 통합 지도 보조 마커 타입 (map_markers)
export interface MapMarker {
	id: string;
	reg_no?: number;
	type: "poi";
	name: string;
	river: RiverType;
	lat: number;
	lng: number;
	category?: string;
	related_station_id?: string;
	color?: string;
	description?: string;
}

export interface Station {
	id?: string;
	name: string;
	lat: number;
	lng: number;
	type: StationType;
	river: RiverType;
	color?: string;
	path?: [number, number][];
	history?: { date: string; desc: string }[];
	features?: string[];
	instruments?: string[];
	is_deleted?: boolean;
	office?: string;
	address?: string;
	facility_type?: string;
	install_date?: string;
	related_station_id?: string;
	description?: string;
}

// 수계별 아이콘 매핑
export const RIVER_ICONS: Record<RiverType, LucideIcon> = {
	han: Droplets,
	bukhan: Mountain,
	namhan: Waves,
	imjin: AlertTriangle,
	pyeongtaek: Waves,
};

// 수계별 색상 및 설정
export const RIVER_CONFIG: Record<
	RiverType,
	{ label: string; labelEn: string; color: string; bgClass: string }
> = {
	bukhan: {
		label: "북한강",
		labelEn: "North Han",
		color: "#06b6d4",
		bgClass: "cyan",
	},
	namhan: {
		label: "남한강",
		labelEn: "South Han",
		color: "#3b82f6",
		bgClass: "blue",
	},
	han: {
		label: "한강본류",
		labelEn: "Han River",
		color: "#6366f1",
		bgClass: "indigo",
	},
	imjin: {
		label: "임진강",
		labelEn: "Imjin River",
		color: "#f97316",
		bgClass: "orange",
	},
	pyeongtaek: {
		label: "평택호",
		labelEn: "Pyeongtaek Lake",
		color: "#10b981",
		bgClass: "emerald",
	},
};

// 타입별 설정
export const TYPE_CONFIG: Record<
	StationType,
	{ label: string; color: string }
> = {
	station: { label: "국가 측정소", color: "#0033cc" },
	small: { label: "소규모 감시망", color: "#0d9488" },
	poi: { label: "관심지점", color: "#ef4444" },
};

/**
 * 측정소의 색상을 결정하는 헬퍼 함수
 * 우선순위: 수계 색상 (관심지점 등) > 타입 색상 (국가/소규모)
 */
export function getStationColor(station: Station): string {
	if (!station) return "#6366f1";
	if (station.color) return station.color;
	if (station.type === "poi")
		return (station.river && RIVER_CONFIG[station.river]?.color) || "#ef4444";
	if (station.type === "station" || station.type === "small")
		return TYPE_CONFIG[station.type]?.color || "#0033cc";
	return (station.river && RIVER_CONFIG[station.river]?.color) || "#6366f1";
}

/**
 * 측정소의 배열 필드(instruments, features, history 등)를 안전하게 파싱하는 헬퍼 함수
 */
export function parseStationArray<T = string>(field: any): T[] {
	if (!field) return [];
	if (Array.isArray(field)) return field;
	if (typeof field === "string") {
		const trimmed = field.trim();
		if (!trimmed) return [];
		if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
			try {
				const parsed = JSON.parse(trimmed.replace(/'/g, '"'));
				return Array.isArray(parsed) ? parsed : [];
			} catch {
				return trimmed
					.slice(1, -1)
					.split(",")
					.map(
						(s: string) => s.trim().replace(/^['"]|['"]$/g, "") as unknown as T,
					);
			}
		}
		return [trimmed as unknown as T];
	}
	return [];
}

/**
 * 수계별 측정소 그룹핑 헬퍼 함수
 */
export function groupStationsByRiver(
	stations: Station[],
): Record<RiverType, Station[]> {
	const groups: Record<RiverType, Station[]> = {
		bukhan: [],
		namhan: [],
		han: [],
		imjin: [],
		pyeongtaek: [],
	};

	stations.forEach((s) => {
		if (s.river && groups[s.river]) {
			groups[s.river].push(s);
		}
	});

	return groups;
}

// --- 장비 프리셋 ---
export const EQUIPMENT_PRESETS: Equipment[] = [
	// 일반항목
	{ item: "일반항목", manufacturer: "YSI", model: "YSI6600EDS" },
	{ item: "일반항목", manufacturer: "YSI/Xylem", model: "EXO2" },
	{ item: "일반항목", manufacturer: "YSI", model: "YSI600XL" },
	{ item: "일반항목", manufacturer: "기술과환경", model: "M-3000U" },
	// 총유기탄소 (TOC)
	{ item: "TOC", manufacturer: "시마즈", model: "TOC-4200" },
	{ item: "TOC", manufacturer: "시마즈", model: "TOC-4110" },
	{ item: "TOC", manufacturer: "HSKorea", model: "HATA-4000" },
	{ item: "TOC", manufacturer: "HSKorea", model: "HATA-4000B" },
	{ item: "TOC", manufacturer: "HSKorea", model: "HATA-4000H" },
	{ item: "TOC", manufacturer: "비엘프로세스", model: "Star TOCk" },
	{ item: "TOC", manufacturer: "비엘프로세스", model: "MoniLyzer TOC-2040" },
	// 총질소 (TN)
	{ item: "TN", manufacturer: "HSKorea", model: "HATN-4000" },
	{ item: "TN", manufacturer: "HSKorea", model: "HATN-2000" },
	{ item: "TN", manufacturer: "백년기술", model: "Robochem TN-2060" },
	{ item: "TN", manufacturer: "백년기술", model: "Robochem A2-TN" },
	{ item: "TN", manufacturer: "백년기술", model: "Robochem A4-TN" },
	{ item: "TN", manufacturer: "동문이엔티", model: "ECOWATCH 3300" },
	{ item: "TN", manufacturer: "비엘프로세스", model: "MoniLyzer TN(Cd)-1100" },
	// 총인 (TP)
	{ item: "TP", manufacturer: "HSKorea", model: "HATP-4000" },
	{ item: "TP", manufacturer: "HSKorea", model: "HATP-2000" },
	{ item: "TP", manufacturer: "백년기술", model: "Robochem TP-2002" },
	{ item: "TP", manufacturer: "백년기술", model: "Robochem A4-TP" },
	{ item: "TP", manufacturer: "백년기술", model: "Robochem TP" },
	{ item: "TP", manufacturer: "동문이엔티", model: "ECOWATCH 3400" },
	{ item: "TP", manufacturer: "비엘프로세스", model: "MoniLyzer TP-1010" },
	// Bio
	{ item: "Bio", manufacturer: "Systea", model: "EasyChem TOX EW" },
	{ item: "Bio", manufacturer: "microLAN", model: "iTOXcontrol" },
	{ item: "Bio", manufacturer: "bbe", model: "Daphnia Toximeter" },
	{ item: "Bio", manufacturer: "제이엠이엔비", model: "DaphTOX-monitor" },
	{ item: "Bio", manufacturer: "HSKorea", model: "HATOX-2000" },
	{ item: "Algae", manufacturer: "bbe", model: "Algae Torch" },
	{ item: "Algae", manufacturer: "bbe", model: "Algae Online Analyzer" },
	{ item: "Algae", manufacturer: "Trilux", model: "Trilux Technologies" },
	// 중금속 / 페놀
	{ item: "중금속", manufacturer: "비엘프로세스", model: "OVA-7100" },
	{ item: "페놀", manufacturer: "비엘프로세스", model: "MoniLyzer-Phenol" },
	// VOCs
	{ item: "VOCs", manufacturer: "PerkinElmer", model: "Clarus 680" },
	{ item: "VOCs", manufacturer: "PerkinElmer", model: "Clarus 680 (APK2950W)" },
	{ item: "VOCs", manufacturer: "PerkinElmer", model: "Clarus 690 (APK2950W)" },
	{
		item: "VOCs",
		manufacturer: "한국애질런트 / KNR",
		model: "Agilent 8860 GC / APK2950W",
	},
];
