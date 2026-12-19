"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";

const SHEETS_2026_TABLE = "reagent_order_sheets";
const REAGENT_YEAR = 2027;

export interface ReagentOrderSheet2026 {
	id: string;
	title: string;
	deadline: string;
	deliveryDate: string;
	sortOrder: number;
	cells: Record<string, Record<string, string>>;
	createdAt?: string;
}

export async function updateReagentCell2026(
	sheetId: string,
	rowId: string,
	groupName: string,
	value: string,
): Promise<{ success: boolean; error?: string }> {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	if (!user) {
		return { success: false, error: "로그인이 필요합니다." };
	}
	const trimmed = value.trim();

	const { error: rpcErr } = await supabase.rpc(
		"update_reagent_cell_2026_atomic",
		{
			p_sheet_id: sheetId,
			p_row_id: rowId,
			p_person: groupName,
			p_value: trimmed,
		},
	);

	if (!rpcErr) {
		revalidatePath("/reagents");
		return { success: true };
	}

	const { data: existing, error: fetchErr } = await supabase
		.from(SHEETS_2026_TABLE)
		.select("id, cells")
		.eq("id", sheetId)
		.single();

	if (fetchErr || !existing) {
		return {
			success: false,
			error: fetchErr?.message || "시트를 찾을 수 없습니다.",
		};
	}

	const currentCells =
		(existing.cells as Record<string, Record<string, string>> | null) || {};
	const rowCells = { ...(currentCells[rowId] || {}) };

	if (!trimmed || trimmed === "0") {
		delete rowCells[groupName];
	} else {
		rowCells[groupName] = trimmed;
	}

	const nextCells = { ...currentCells, [rowId]: rowCells };
	const { error: updateErr } = await supabase
		.from(SHEETS_2026_TABLE)
		.update({ cells: nextCells })
		.eq("id", sheetId);

	if (updateErr) {
		return { success: false, error: updateErr.message };
	}

	revalidatePath("/reagents");
	return { success: true };
}

export async function upsertReagentSheetMeta2026(input: {
	id?: string;
	title: string;
	deadline: string;
	deliveryDate: string;
}): Promise<{ success: boolean; sheetId?: string; error?: string }> {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	if (!user) {
		return { success: false, error: "로그인이 필요합니다." };
	}
	const cleanTitle = input.title.trim();
	if (!cleanTitle) {
		return { success: false, error: "회차 제목을 입력해주세요." };
	}

	if (input.id) {
		const { error: updateErr } = await supabase
			.from(SHEETS_2026_TABLE)
			.update({
				title: cleanTitle,
				deadline: input.deadline.trim() || "-",
				delivery_date: input.deliveryDate.trim() || "-",
			})
			.eq("id", input.id);

		if (updateErr) {
			return { success: false, error: updateErr.message };
		}

		revalidatePath("/reagents");
		return { success: true, sheetId: input.id };
	}

	const { data: created, error: insertErr } = await supabase
		.from(SHEETS_2026_TABLE)
		.insert({
			year: REAGENT_YEAR,
			title: cleanTitle,
			deadline: input.deadline.trim() || "-",
			delivery_date: input.deliveryDate.trim() || "-",
			cells: {},
		})
		.select("id")
		.single();

	if (insertErr || !created) {
		return {
			success: false,
			error: insertErr?.message || "회차 생성에 실패했습니다.",
		};
	}

	revalidatePath("/reagents");
	return { success: true, sheetId: created.id };
}

export async function deleteReagentSheet2026(
	sheetId: string,
): Promise<{ success: boolean; error?: string }> {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();
	if (!user) {
		return { success: false, error: "로그인이 필요합니다." };
	}
	const { error } = await supabase
		.from(SHEETS_2026_TABLE)
		.delete()
		.eq("id", sheetId);

	if (error) {
		return { success: false, error: error.message };
	}
	revalidatePath("/reagents");
	return { success: true };
}
