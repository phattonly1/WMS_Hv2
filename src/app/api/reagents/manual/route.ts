import * as fflate from "fflate";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

const FILE_NAME = "수질자동측정기기_사용시약_제조법.xlsx";
const STORAGE_BUCKET = "Manual";
const STORAGE_PATH = "reagent_manual.xlsx";

export interface ExcelManualRecipe {
	category: string;
	number: number;
	title: string;
	deviceText: string;
	methodText: string;
	storage: string;
}

const SHEET_TO_CATEGORY: [string, string][] = [
	["xl/worksheets/sheet3.xml", "TOC"],
	["xl/worksheets/sheet4.xml", "TN"],
	["xl/worksheets/sheet5.xml", "TP"],
	["xl/worksheets/sheet6.xml", "HM"],
	["xl/worksheets/sheet7.xml", "Phenol"],
	["xl/worksheets/sheet8.xml", "생물감시"],
	["xl/worksheets/sheet9.xml", "STD"],
];

function decodeXmlEntities(str: string): string {
	return str
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&apos;/g, "'");
}

function parseExcelManualRecipes(fileBuffer: Buffer): ExcelManualRecipe[] {
	const files = fflate.unzipSync(new Uint8Array(fileBuffer));
	const ssFile = files["xl/sharedStrings.xml"];
	if (!ssFile) return [];

	const ssXml = new TextDecoder().decode(ssFile);
	const strings = [...ssXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
		decodeXmlEntities(
			[...(m[1] ?? "").matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)]
				.map((t) => t[1] ?? "")
				.join(""),
		),
	);

	const recipes: ExcelManualRecipe[] = [];

	for (const [sheetPath, category] of SHEET_TO_CATEGORY) {
		const sheetFile = files[sheetPath];
		if (!sheetFile) continue;
		const xml = new TextDecoder().decode(sheetFile);

		let current: {
			category: string;
			number: number;
			title: string;
			deviceText: string;
			methodLines: string[];
			storage: string;
			inMethod: boolean;
		} | null = null;

		const flush = () => {
			if (!current) return;
			recipes.push({
				category: current.category,
				number: current.number,
				title: current.title,
				deviceText: current.deviceText,
				methodText: current.methodLines.join(" ").replace(/\s+/g, " ").trim(),
				storage: current.storage,
			});
			current = null;
		};

		for (const row of xml.matchAll(/<row r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
			const rowNum = Number(row[1]);
			if (rowNum <= 1) continue;

			const cMap: Record<string, string> = {};
			for (const c of (row[2] ?? "").matchAll(
				/<c r="([A-Z]+)\d+"([^>]*)>(?:<v>([^<]*)<\/v>)?/g,
			)) {
				const colKey = c[1];
				const attrs = c[2] ?? "";
				const rawVal = c[3];
				if (colKey && rawVal !== undefined) {
					cMap[colKey] = /t="s"/.test(attrs)
						? (strings[Number(rawVal)] ?? "")
						: rawVal;
				}
			}

			const colC = (cMap.C ?? "").trim();
			const colD = (cMap.D ?? "").trim();

			if (colC && /^\d+$/.test(colC) && colD) {
				flush();
				current = {
					category,
					number: Number(colC),
					title: colD,
					deviceText: "",
					methodLines: [],
					storage: "",
					inMethod: false,
				};
				continue;
			}

			if (!current || !colD) continue;

			if (colD.startsWith("□ 사용기기")) {
				current.inMethod = false;
				current.deviceText = colD.replace(/^□\s*사용기기\s*:\s*/, "").trim();
			} else if (colD.startsWith("□ 보관방법")) {
				current.inMethod = false;
				current.storage = colD.replace(/^□\s*보관방법\s*:\s*/, "").trim();
			} else if (colD.startsWith("□ 제조방법")) {
				current.inMethod = true;
				const inline = colD.replace(/^□\s*제조방법\s*:\s*/, "").trim();
				if (inline) current.methodLines.push(inline);
			} else if (colD.startsWith("□")) {
				current.inMethod = false;
			} else if (current.inMethod) {
				current.methodLines.push(colD.replace(/^·\s*/, "").trim());
			}
		}
		flush();
	}

	return recipes;
}

export async function GET(request: NextRequest) {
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
		const { data: blob, error: storageErr } = await supabase.storage
			.from(STORAGE_BUCKET)
			.download(STORAGE_PATH);

		if (storageErr || !blob) {
			return NextResponse.json(
				{ error: "파일을 찾을 수 없습니다." },
				{ status: 404 },
			);
		}

		const fileBuffer = Buffer.from(await blob.arrayBuffer());

		if (request.nextUrl.searchParams.get("format") === "json") {
			const recipes = parseExcelManualRecipes(fileBuffer);
			return NextResponse.json({ recipes });
		}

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
