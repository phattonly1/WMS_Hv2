import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

const PLAN_ROW_ID = "default";

export async function GET() {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();

	if (!user) {
		return NextResponse.json(
			{ error: "로그인이 필요합니다." },
			{ status: 401 },
		);
	}

	const { data, error } = await supabase
		.from("contracts_plans")
		.select("plan_data, updated_by, updated_at")
		.eq("id", PLAN_ROW_ID)
		.maybeSingle();

	if (error) {
		return NextResponse.json(
			{ error: error.message || "DB 조회 실패" },
			{ status: 500 },
		);
	}

	return NextResponse.json({
		plan: data?.plan_data ?? null,
		updatedBy: data?.updated_by ?? null,
		updatedAt: data?.updated_at ?? null,
	});
}

export async function POST(request: NextRequest) {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();

	if (!user) {
		return NextResponse.json(
			{ error: "로그인이 필요합니다." },
			{ status: 401 },
		);
	}

	try {
		const body = (await request.json()) as { plan?: unknown };
		if (!body.plan || typeof body.plan !== "object") {
			return NextResponse.json(
				{ error: "유효한 계획 데이터가 아닙니다." },
				{ status: 400 },
			);
		}

		const nowIso = new Date().toISOString();
		const { error } = await supabase.from("contracts_plans").upsert(
			{
				id: PLAN_ROW_ID,
				plan_data: body.plan,
				updated_by: user.email || user.id,
				updated_at: nowIso,
			},
			{ onConflict: "id" },
		);

		if (error) {
			return NextResponse.json(
				{ error: error.message || "DB 저장 실패" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ ok: true, updatedAt: nowIso });
	} catch {
		return NextResponse.json(
			{ error: "요청 본문을 처리할 수 없습니다." },
			{ status: 400 },
		);
	}
}
