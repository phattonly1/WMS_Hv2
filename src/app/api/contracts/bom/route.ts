import { existsSync, readFileSync } from "node:fs";
import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

const BUCKET = "contracts-private";
const SIGNED_URL_EXPIRES_SEC = 300; // 5분 만료

interface BomSectionLike {
	imageSrc?: string;
	[key: string]: unknown;
}

interface BomModelLike {
	sections?: BomSectionLike[];
	[key: string]: unknown;
}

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

	let rawText = "";
	const localBomPath = "C:\\Users\\phatt\\Downloads\\bom_handover.json";
	if (process.env.NODE_ENV === "development" && existsSync(localBomPath)) {
		rawText = readFileSync(localBomPath, "utf8");
	} else {
		const { data: blob, error } = await supabase.storage
			.from(BUCKET)
			.download("bom/bom_handover.json");

		if (error || !blob) {
			return NextResponse.json({ bom: null, source: "missing" });
		}
		rawText = await blob.text();
	}

	try {
		const bomJson = JSON.parse(rawText) as Record<string, BomModelLike>;

		// 도해 이미지 경로를 5분 만료 Signed URL로 치환
		const imgPaths = new Set<string>();
		for (const model of Object.values(bomJson)) {
			for (const sec of model.sections ?? []) {
				if (typeof sec.imageSrc === "string" && sec.imageSrc.trim()) {
					const filename = sec.imageSrc.split("/").pop();
					if (filename) imgPaths.add(`bom/image/${filename}`);
				}
			}
		}

		const signedMap = new Map<string, string>();
		if (imgPaths.size > 0) {
			const pathsArr = Array.from(imgPaths);
			const { data: signedList } = await supabase.storage
				.from(BUCKET)
				.createSignedUrls(pathsArr, SIGNED_URL_EXPIRES_SEC);

			if (signedList) {
				for (const item of signedList) {
					if (item.path && item.signedUrl) {
						signedMap.set(item.path, item.signedUrl);
					}
				}
			}
		}

		for (const model of Object.values(bomJson)) {
			for (const sec of model.sections ?? []) {
				if (typeof sec.imageSrc === "string" && sec.imageSrc.trim()) {
					const filename = sec.imageSrc.split("/").pop();
					const key = filename ? `bom/image/${filename}` : "";
					const signedUrl = signedMap.get(key);
					if (signedUrl) {
						sec.imageSrc = signedUrl;
					}
				}
			}
		}

		return NextResponse.json({ bom: bomJson, source: "supabase" });
	} catch {
		return NextResponse.json(
			{ error: "BOM 데이터 파싱 실패" },
			{ status: 500 },
		);
	}
}
