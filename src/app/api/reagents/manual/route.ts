import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

const FILE_NAME = "수질자동측정기기_사용시약_제조법.xlsx";

export async function GET() {
	const supabase = await createClient();
	const {
		data: { user },
	} = await supabase.auth.getUser();

	if (!user) {
		return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
	}

	try {
		const filePath = path.join(process.cwd(), "private", "reagents", FILE_NAME);
		const fileBuffer = await readFile(filePath);

		return new NextResponse(fileBuffer, {
			status: 200,
			headers: {
				"Content-Type":
					"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
				"Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(FILE_NAME)}`,
				"Cache-Control": "private, no-store",
			},
		});
	} catch {
		return NextResponse.json(
			{ error: "파일을 찾을 수 없습니다." },
			{ status: 404 },
		);
	}
}
