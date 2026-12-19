import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

const ALLOWED_IDS = new Set(["default", "price_master", "task_spec"]);

function resolvePlanId(request: NextRequest): string {
	const raw = request.nextUrl.searchParams.get("id")?.trim() || "default";
	return ALLOWED_IDS.has(raw) ? raw : "default";
}

async function requireAal2(supabase: Awaited<ReturnType<typeof createClient>>) {
	const {
		data: { user },
	} = await supabase.auth.getUser();

	if (!user) {
		return {
			user: null,
			errorResponse: NextResponse.json(
				{ error: "로그인이 필요합니다." },
				{ status: 401 },
			),
		};
	}

	const { data: aal } =
		await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
	if (aal?.currentLevel !== "aal2") {
		return {
			user: null,
			errorResponse: NextResponse.json(
				{ error: "2단계 OTP 인증이 필요합니다." },
				{ status: 403 },
			),
		};
	}

	return { user, errorResponse: null };
}

export async function GET(request: NextRequest) {
	const supabase = await createClient();
	const { errorResponse } = await requireAal2(supabase);
	if (errorResponse) return errorResponse;

	const id = resolvePlanId(request);
	if (id === "price_master") {
		const { data: blob, error: storageErr } = await supabase.storage
			.from("contracts-private")
			.download("price/consumables_master_unified.json");

		if (storageErr || !blob) {
			return NextResponse.json(
				{ error: "단가 마스터 파일을 찾을 수 없습니다." },
				{ status: 404 },
			);
		}

		try {
			const parsed = JSON.parse(await blob.text());
			return NextResponse.json({
				id,
				plan: parsed,
				updatedBy: null,
				updatedAt: null,
			});
		} catch {
			return NextResponse.json(
				{ error: "단가 마스터 JSON 파싱 실패" },
				{ status: 500 },
			);
		}
	}

	const { data, error } = await supabase
		.from("contracts_plans")
		.select("plan_data, updated_by, updated_at")
		.eq("id", id)
		.maybeSingle();

	if (error) {
		console.error("[contracts/plan GET] DB error:", error);
		return NextResponse.json({ error: "DB 조회 실패" }, { status: 500 });
	}

	return NextResponse.json({
		id,
		plan: data?.plan_data ?? null,
		updatedBy: data?.updated_by ?? null,
		updatedAt: data?.updated_at ?? null,
	});
}

export async function POST(request: NextRequest) {
	const supabase = await createClient();
	const { user, errorResponse } = await requireAal2(supabase);
	if (errorResponse || !user) return errorResponse;

	const id = resolvePlanId(request);

	try {
		const body = (await request.json()) as { plan?: unknown };
		if (!body.plan || typeof body.plan !== "object") {
			return NextResponse.json(
				{ error: "유효한 데이터가 아닙니다." },
				{ status: 400 },
			);
		}

		const nowIso = new Date().toISOString();
		if (id === "price_master") {
			if (!Array.isArray(body.plan)) {
				return NextResponse.json(
					{ error: "단가 마스터는 배열 형식이어야 합니다." },
					{ status: 400 },
				);
			}
			const jsonBytes = new TextEncoder().encode(
				`${JSON.stringify(body.plan, null, 2)}\n`,
			);
			const { error: uploadErr } = await supabase.storage
				.from("contracts-private")
				.upload("price/consumables_master_unified.json", jsonBytes, {
					contentType: "application/json; charset=utf-8",
					upsert: true,
				});

			if (uploadErr) {
				console.error("[contracts/plan POST] Storage upload error:", uploadErr);
				return NextResponse.json(
					{ error: "단가 마스터 저장 실패" },
					{ status: 500 },
				);
			}

			return NextResponse.json({ ok: true, id, updatedAt: nowIso });
		}

		const { error } = await supabase.from("contracts_plans").upsert(
			{
				id,
				plan_data: body.plan,
				updated_by: user.email || user.id,
				updated_at: nowIso,
			},
			{ onConflict: "id" },
		);

		if (error) {
			console.error("[contracts/plan POST] DB error:", error);
			return NextResponse.json({ error: "DB 저장 실패" }, { status: 500 });
		}

		return NextResponse.json({ ok: true, id, updatedAt: nowIso });
	} catch {
		return NextResponse.json(
			{ error: "요청 본문을 처리할 수 없습니다." },
			{ status: 400 },
		);
	}
}
