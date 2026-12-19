import type { ReagentOrderSheet2026 } from "@/app/reagents/actions";
import type { Station } from "@/app/map/stationData";
import { createClient } from "./client";

export async function fetchStations(): Promise<Station[]> {
	const supabase = createClient();

	const { data: masterData, error: masterErr } = await supabase
		.from("stations_master")
		.select("*")
		.neq("type", "arrow")
		.order("name");

	if (masterErr) {
		console.error("fetchStations error:", masterErr);
		throw masterErr;
	}

	if (!masterData) {
		return [];
	}

	const stations: Station[] = (masterData as Record<string, unknown>[]).map(
		(m) => {
			const meta =
				m.meta && typeof m.meta === "object"
					? (m.meta as Record<string, unknown>)
					: {};
			const sId = String(meta.station_id || m.id);
			const rawAssets = Array.isArray(meta.assets)
				? (meta.assets as { model?: string; status?: string }[])
				: [];
			const instruments: string[] = [];
			for (const a of rawAssets) {
				if (!a.model) continue;
				const modelStr = a.status === "종료" ? `${a.model} (X)` : a.model;
				if (!instruments.includes(modelStr)) {
					instruments.push(modelStr);
				}
			}

			return {
				id: m.type === "poi" ? String(m.id) : sId,
				name: String(m.name || ""),
				lat: Number(meta.lat) || 0,
				lng: Number(meta.lng) || 0,
				type: m.type as Station["type"],
				river: m.river as Station["river"],
				office: typeof meta.office === "string" ? meta.office : undefined,
				address: typeof meta.address === "string" ? meta.address : undefined,
				description:
					typeof meta.description === "string" ? meta.description : undefined,
				facility_type:
					typeof meta.facility_type === "string"
						? meta.facility_type
						: undefined,
				install_date:
					typeof meta.install_date === "string" ? meta.install_date : undefined,
				instruments,
				features: Array.isArray(meta.features)
					? (meta.features as string[])
					: [],
				history: Array.isArray(meta.history)
					? (meta.history as { date: string; desc: string }[])
					: [],
				related_station_id:
					typeof meta.related_station_id === "string"
						? meta.related_station_id
						: undefined,
				angle: Number(meta.angle) || 0,
				color: typeof meta.color === "string" ? meta.color : undefined,
			};
		},
	);

	return stations;
}

// 소모품 목록 가져오기
export async function fetchSupplies() {
	const supabase = createClient();
	const { data, error } = await supabase
		.from("supplies")
		.select("*")
		.order("name", { ascending: true });

	if (error) {
		console.error("fetchSupplies error:", error);
		throw error;
	}
	// DB의 category를 UI의 device로 매핑
	return (data || []).map((item) => ({
		...item,
		device: item.category || "미분류",
	}));
}

// 소모품 로그 가져오기
export async function fetchLogs(type: "REQ" | "OUT" | "OUT_RETURN") {
	const supabase = createClient();
	let query = supabase
		.from("supply_logs")
		.select("*")
		.order("created_at", { ascending: false })
		.limit(100);

	if (type === "OUT_RETURN") {
		query = query.in("type", ["OUT", "RETURN"]);
	} else {
		query = query.eq("type", type);
	}

	const { data, error } = await query;

	if (error) {
		console.error("fetchLogs error:", error);
		throw error;
	}
	return data || [];
}

// 2027년 제조시약 주문 회차 목록 가져오기 (reagent_order_sheets, year=2027)
export async function fetchReagentSheets2026(): Promise<
	ReagentOrderSheet2026[]
> {
	const supabase = createClient();
	const { data, error } = await supabase
		.from("reagent_order_sheets")
		.select("id, title, deadline, delivery_date, cells")
		.eq("year", 2027)
		.order("delivery_date", { ascending: true });

	if (error) {
		console.error("fetchReagentSheets2026 error:", error);
		throw error;
	}

	return (data || []).map((row, idx) => ({
		id: row.id,
		title: row.title,
		deadline: row.deadline || "-",
		deliveryDate: row.delivery_date || "-",
		sortOrder: idx + 1,
		cells:
			row.cells && typeof row.cells === "object"
				? (row.cells as Record<string, Record<string, string>>)
				: {},
	}));
}
