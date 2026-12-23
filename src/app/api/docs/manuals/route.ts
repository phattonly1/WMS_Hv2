import { NextResponse } from "next/server";
import { getAllManualCategories } from "@/app/docs/markdownLoader";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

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

	const { data: aal } =
		await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
	if (aal?.currentLevel !== "aal2") {
		return NextResponse.json(
			{ error: "2단계 OTP 인증이 필요합니다." },
			{ status: 403 },
		);
	}

	const categories = getAllManualCategories();
	return NextResponse.json({ categories });
}
