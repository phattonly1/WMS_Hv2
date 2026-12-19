"use server";

import { createClient } from "@/utils/supabase/server";
import type { MapMarker, Station, StationMaster } from "./stationData";

// 측정소 추가/수정 (stations_master 5컬럼 통합 테이블)
export async function upsertStation(stationData: Partial<Station>) {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	if (!user) return { error: "로그인이 필요합니다." };

	const { id, ...rest } = stationData;
	const isMarker = rest.type === "poi";

	if (isMarker) {
		const meta: Record<string, unknown> = {
			lat: Number(rest.lat),
			lng: Number(rest.lng),
		};
		if (rest.color) meta.color = rest.color;
		if (rest.description) meta.description = rest.description;
		const markerItem: Record<string, unknown> = {
			name: rest.name,
			type: rest.type,
			river: rest.river,
			meta,
		};
		const res = id
			? await supabase
					.from("stations_master")
					.update(markerItem)
					.eq("id", id)
					.select()
			: await supabase.from("stations_master").insert(markerItem).select();

		if (res.error) {
			console.error("upsertStation(poi) DB error:", res.error);
			return { error: res.error.message };
		}
		return { success: true, id: res.data?.[0]?.id };
	}

	const item: Record<string, unknown> = {
		name: rest.name,
		type: rest.type,
		river: rest.river,
	};

	const metaPatch: Record<string, unknown> = {
		lat: Number(rest.lat),
		lng: Number(rest.lng),
	};
	if (rest.office !== undefined) metaPatch.office = rest.office;
	if (rest.address !== undefined) metaPatch.address = rest.address;
	if (rest.facility_type !== undefined)
		metaPatch.facility_type = rest.facility_type;
	if (rest.install_date !== undefined)
		metaPatch.install_date = rest.install_date;
	if (rest.description !== undefined) metaPatch.description = rest.description;
	if (rest.features) metaPatch.features = rest.features;
	if (rest.history) metaPatch.history = rest.history;
	item.meta = metaPatch;

	const isUuid =
		/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
			id || "",
		);
	const query = supabase.from("stations_master");
	let res;
	if (id) {
		let updateQuery = query.update(item);
		if (isUuid) {
			updateQuery = updateQuery.eq("id", id);
		} else {
			updateQuery = updateQuery.eq("meta->>station_id", id);
		}
		const updateRes = await updateQuery.select();

		if (updateRes.data && updateRes.data.length > 0) {
			res = updateRes;
		} else {
			metaPatch.station_id = id.startsWith("ST_") ? id : `ST_${Date.now()}`;
			item.meta = metaPatch;
			res = await supabase.from("stations_master").insert(item).select();
		}
	} else {
		metaPatch.station_id = `ST_${Date.now()}`;
		item.meta = metaPatch;
		res = await supabase.from("stations_master").insert(item).select();
	}

	if (res.error) {
		console.error("upsertStation DB error:", res.error);
		return { error: res.error.message };
	}

	if (!res.data || res.data.length === 0) {
		console.error("upsertStation: 0 rows affected:", id);
		return { error: "데이터가 반영되지 않았습니다. 권한을 확인해주세요." };
	}

	const firstRow = res.data[0];
	return {
		success: true,
		id:
			(firstRow as { station_id?: string; id?: string }).station_id ||
			(firstRow as { id?: string }).id,
	};
}

// ============================================================
// 측정소 마스터 (stations_master) 액션
// ============================================================
export async function upsertStationMaster(data: Partial<StationMaster>) {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	if (!user) return { error: "로그인이 필요합니다." };
	const { id, ...item } = data;

	const matchKey = id || (item as { station_id?: string }).station_id;
	const isUuid =
		/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
			matchKey || "",
		);

	let res;
	if (matchKey) {
		const updateRes = await supabase
			.from("stations_master")
			.update(item)
			.eq(isUuid ? "id" : "station_id", matchKey)
			.select();

		if (updateRes.data && updateRes.data.length > 0) {
			res = updateRes;
		} else {
			res = await supabase.from("stations_master").insert(item).select();
		}
	} else {
		res = await supabase.from("stations_master").insert(item).select();
	}

	if (res.error) {
		console.error("upsertStationMaster error:", res.error);
		return { error: res.error.message };
	}
	return { success: true, data: res.data?.[0] };
}

// ============================================================
// 지도 보조 마커 (stations_master 내 type='poi') 액션
// ============================================================
export async function upsertMapMarker(data: Partial<MapMarker>) {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	if (!user) return { error: "로그인이 필요합니다." };
	const {
		id,
		category,
		related_station_id,
		color,
		description,
		lat,
		lng,
		...base
	} = data;
	const meta: Record<string, unknown> = {};
	if (lat !== undefined) meta.lat = Number(lat);
	if (lng !== undefined) meta.lng = Number(lng);
	if (category !== undefined) meta.category = category;
	if (related_station_id !== undefined)
		meta.related_station_id = related_station_id;
	if (color !== undefined) meta.color = color;
	if (description !== undefined) meta.description = description;

	const item: Record<string, unknown> = { ...base, meta };

	const res = id
		? await supabase.from("stations_master").update(item).eq("id", id).select()
		: await supabase.from("stations_master").insert(item).select();

	if (res.error) {
		console.error("upsertMapMarker error:", res.error);
		return { error: res.error.message };
	}
	return { success: true, data: res.data?.[0] };
}

export async function deleteMapMarker(id: string) {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	if (!user) return { error: "로그인이 필요합니다." };
	const { error } = await supabase
		.from("stations_master")
		.delete()
		.eq("id", id);
	if (error) return { error: error.message };
	return { success: true };
}
