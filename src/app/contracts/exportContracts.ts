"use client";

import * as fflate from "fflate";
import {
	type ConsumableItem,
	type HandoverPlanState,
	isDiscontinuedItem,
	MANUFACTURERS,
	parseBaseQty,
	resolveUnitPrice,
} from "./types";

function escapeXml(str: string): string {
	return str
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

/** 1-based column index (1=A, 2=B, ...) -> Excel column letter */
function colLetter(colNum: number): string {
	let n = colNum;
	let s = "";
	while (n > 0) {
		const mod = (n - 1) % 26;
		s = String.fromCharCode(65 + mod) + s;
		n = Math.floor((n - 1) / 26);
	}
	return s;
}

type CellSpec =
	| { t: "s"; v: string; s: number }
	| { t: "n"; v: number; s: number }
	| { t: "f"; f: string; v?: number; s: number }
	| { t: "e"; s: number };

interface RowSpec {
	cells: Record<number, CellSpec>;
	ht?: number;
}

// ============================================================================
// Refined Executive Style Palette (Single-sheet 산출내역서)
// Deep Navy #1B365D | Slate #334155 | Ice Tint #EFF6FF | Soft Gray #F8FAFC
// Hairline Border #E2E8F0 | Accent Border #1B365D
// ============================================================================
const S = {
	EMPTY: 0,
	// Header Banner & Meta
	TITLE_BANNER: 1, // #1B365D, White 16pt Bold, Left indent 1
	SUBTITLE_BAR: 2, // #F1F5F9, Slate 9.5pt, Left indent 1, bottom thin #CBD5E1
	// KPI Summary Strip
	KPI_LABEL: 3, // #F8FAFC, Slate 8.5pt Bold, Center, thin #E2E8F0
	KPI_VAL_NUM: 4, // White, #1B365D 13pt Bold, Center, #,##0"원", thin #E2E8F0
	KPI_VAL_TXT: 5, // White, #1B365D 13pt Bold, Center, thin #E2E8F0
	KPI_VAL_GRAND: 6, // #EFF6FF, #1B365D 13.5pt Bold, Center, #,##0"원", medium #1B365D bottom
	// Table Header
	TH: 7, // #1B365D, White 9.5pt Bold, Center, wrapText, bottom medium #0F172A
	// Body Rows (White)
	TD_L: 8, // White, 9.5pt, Left, wrapText, hairline #E2E8F0
	TD_C: 9, // White, 9.5pt, Center, wrapText, hairline #E2E8F0
	TD_NUM_R: 10, // White, 9.5pt, Right, #,##0, hairline #E2E8F0
	TD_NUM_C: 11, // White, 9.5pt, Center, #,##0, hairline #E2E8F0
	TD_BOLD_L: 12, // White, 9.5pt Bold, Left, wrapText, hairline #E2E8F0
	TD_BOLD_R: 13, // White, 9.5pt Bold, Right, #,##0, hairline #E2E8F0
	// Body Rows (Zebra #F8FAFC)
	TD_Z_L: 14,
	TD_Z_C: 15,
	TD_Z_NUM_R: 16,
	TD_Z_NUM_C: 17,
	TD_Z_BOLD_L: 18,
	TD_Z_BOLD_R: 19,
	// Badges
	BADGE_MAINT: 20, // #EFF6FF, #1E40AF 8.5pt Bold, Center
	BADGE_MAT: 21, // #ECFDF5, #065F46 8.5pt Bold, Center
	BADGE_WARN: 22, // #FEF3C7, #92400E 8.5pt Bold, Center
	// Vendor Subtotal Row
	SUB_LABEL: 23, // #F1F5F9, #1B365D 9.5pt Bold, Left indent 1, top thin #94A3B8, bottom thin #94A3B8
	SUB_EMPTY: 24, // #F1F5F9, top/bottom thin #94A3B8
	SUB_NUM: 25, // #F1F5F9, #1B365D 9.5pt Bold, Right, #,##0, top/bottom thin #94A3B8
	// Grand Total Block
	TOT_LABEL: 26, // #EFF6FF, #1B365D 10pt Bold, Center, top double #1B365D, bottom thin #94A3B8
	TOT_NUM: 27, // #EFF6FF, #1B365D 10.5pt Bold, Right, #,##0, top double #1B365D, bottom thin #94A3B8
	VAT_LABEL: 28, // #F8FAFC, #475569 9.5pt Bold, Center, thin #CBD5E1
	VAT_NUM: 29, // #F8FAFC, #334155 10pt Bold, Right, #,##0, thin #CBD5E1
	GRAND_LABEL: 30, // #1B365D, White 10.5pt Bold, Center, medium #1B365D
	GRAND_NUM: 31, // #1B365D, White 11pt Bold, Right, #,##0"원", medium #1B365D
} as const;

function buildStylesXml(): string {
	return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="165" formatCode="#,##0"/>
    <numFmt numFmtId="166" formatCode="#,##0&quot;원&quot;"/>
  </numFmts>
  <fonts count="14">
    <!-- 0: 기본 10pt -->
    <font><sz val="10"/><color rgb="FF1E293B"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 1: 타이틀 16pt Bold White -->
    <font><b/><sz val="16"/><color rgb="FFFFFFFF"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 2: 서브타이틀 9.5pt Slate -->
    <font><sz val="9.5"/><color rgb="FF475569"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 3: KPI 라벨 8.5pt Bold Slate -->
    <font><b/><sz val="8.5"/><color rgb="FF64748B"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 4: KPI 값 13pt Bold Navy -->
    <font><b/><sz val="13"/><color rgb="FF1B365D"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 5: 테이블 헤더 9.5pt Bold White -->
    <font><b/><sz val="9.5"/><color rgb="FFFFFFFF"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 6: 본문 9.5pt -->
    <font><sz val="9.5"/><color rgb="FF0F172A"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 7: 본문 Bold 9.5pt -->
    <font><b/><sz val="9.5"/><color rgb="FF0F172A"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 8: 뱃지 유지비 8.5pt Bold Blue -->
    <font><b/><sz val="8.5"/><color rgb="FF1E40AF"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 9: 뱃지 재료비 8.5pt Bold Green -->
    <font><b/><sz val="8.5"/><color rgb="FF065F46"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 10: 뱃지 미확보 8.5pt Bold Amber -->
    <font><b/><sz val="8.5"/><color rgb="FF92400E"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 11: 소계/합계 9.5pt Bold Navy -->
    <font><b/><sz val="9.5"/><color rgb="FF1B365D"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 12: 총계 10.5pt Bold Navy -->
    <font><b/><sz val="10.5"/><color rgb="FF1B365D"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
    <!-- 13: 최종합계 11pt Bold White -->
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="맑은 고딕"/><family val="3"/><charset val="129"/></font>
  </fonts>
  <fills count="9">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <!-- 2: Deep Navy #1B365D -->
    <fill><patternFill patternType="solid"><fgColor rgb="FF1B365D"/><bgColor indexed="64"/></patternFill></fill>
    <!-- 3: Soft Slate #F1F5F9 -->
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
    <!-- 4: Zebra #F8FAFC -->
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>
    <!-- 5: White #FFFFFF -->
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor indexed="64"/></patternFill></fill>
    <!-- 6: Ice Blue #EFF6FF -->
    <fill><patternFill patternType="solid"><fgColor rgb="FFEFF6FF"/><bgColor indexed="64"/></patternFill></fill>
    <!-- 7: Soft Green #ECFDF5 -->
    <fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/><bgColor indexed="64"/></patternFill></fill>
    <!-- 8: Soft Amber #FEF3C7 -->
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="7">
    <!-- 0: none -->
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <!-- 1: hairline #E2E8F0 -->
    <border>
      <left style="thin"><color rgb="FFE2E8F0"/></left>
      <right style="thin"><color rgb="FFE2E8F0"/></right>
      <top style="thin"><color rgb="FFE2E8F0"/></top>
      <bottom style="thin"><color rgb="FFE2E8F0"/></bottom>
      <diagonal/>
    </border>
    <!-- 2: subtitle bottom -->
    <border>
      <left/><right/><top/>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <!-- 3: table header -->
    <border>
      <left style="thin"><color rgb="FF2C4C7E"/></left>
      <right style="thin"><color rgb="FF2C4C7E"/></right>
      <top style="medium"><color rgb="FF1B365D"/></top>
      <bottom style="medium"><color rgb="FF0F172A"/></bottom>
      <diagonal/>
    </border>
    <!-- 4: vendor subtotal (top & bottom #94A3B8) -->
    <border>
      <left style="thin"><color rgb="FFE2E8F0"/></left>
      <right style="thin"><color rgb="FFE2E8F0"/></right>
      <top style="thin"><color rgb="FF94A3B8"/></top>
      <bottom style="thin"><color rgb="FF94A3B8"/></bottom>
      <diagonal/>
    </border>
    <!-- 5: supply total (top double #1B365D, bottom thin #94A3B8) -->
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="double"><color rgb="FF1B365D"/></top>
      <bottom style="thin"><color rgb="FF94A3B8"/></bottom>
      <diagonal/>
    </border>
    <!-- 6: grand total / KPI emphasis -->
    <border>
      <left style="thin"><color rgb="FF2C4C7E"/></left>
      <right style="thin"><color rgb="FF2C4C7E"/></right>
      <top style="medium"><color rgb="FF1B365D"/></top>
      <bottom style="medium"><color rgb="FF1B365D"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="32">
    <!-- 0: EMPTY -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <!-- 1: TITLE_BANNER -->
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <!-- 2: SUBTITLE_BAR -->
    <xf numFmtId="0" fontId="2" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <!-- 3: KPI_LABEL -->
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 4: KPI_VAL_NUM -->
    <xf numFmtId="166" fontId="4" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 5: KPI_VAL_TXT -->
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 6: KPI_VAL_GRAND -->
    <xf numFmtId="166" fontId="4" fillId="6" borderId="5" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 7: TH -->
    <xf numFmtId="0" fontId="5" fillId="2" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <!-- 8: TD_L -->
    <xf numFmtId="0" fontId="6" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <!-- 9: TD_C -->
    <xf numFmtId="0" fontId="6" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <!-- 10: TD_NUM_R -->
    <xf numFmtId="165" fontId="6" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <!-- 11: TD_NUM_C -->
    <xf numFmtId="165" fontId="6" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 12: TD_BOLD_L -->
    <xf numFmtId="0" fontId="7" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <!-- 13: TD_BOLD_R -->
    <xf numFmtId="165" fontId="7" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <!-- 14: TD_Z_L -->
    <xf numFmtId="0" fontId="6" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <!-- 15: TD_Z_C -->
    <xf numFmtId="0" fontId="6" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <!-- 16: TD_Z_NUM_R -->
    <xf numFmtId="165" fontId="6" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <!-- 17: TD_Z_NUM_C -->
    <xf numFmtId="165" fontId="6" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 18: TD_Z_BOLD_L -->
    <xf numFmtId="0" fontId="7" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <!-- 19: TD_Z_BOLD_R -->
    <xf numFmtId="165" fontId="7" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <!-- 20: BADGE_MAINT -->
    <xf numFmtId="0" fontId="8" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 21: BADGE_MAT -->
    <xf numFmtId="0" fontId="9" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 22: BADGE_WARN -->
    <xf numFmtId="0" fontId="10" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 23: SUB_LABEL -->
    <xf numFmtId="0" fontId="11" fillId="3" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <!-- 24: SUB_EMPTY -->
    <xf numFmtId="0" fontId="11" fillId="3" borderId="4" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 25: SUB_NUM -->
    <xf numFmtId="165" fontId="11" fillId="3" borderId="4" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <!-- 26: TOT_LABEL -->
    <xf numFmtId="0" fontId="12" fillId="6" borderId="5" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 27: TOT_NUM -->
    <xf numFmtId="165" fontId="12" fillId="6" borderId="5" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <!-- 28: VAT_LABEL -->
    <xf numFmtId="0" fontId="11" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 29: VAT_NUM -->
    <xf numFmtId="165" fontId="11" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <!-- 30: GRAND_LABEL -->
    <xf numFmtId="0" fontId="13" fillId="2" borderId="6" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <!-- 31: GRAND_NUM -->
    <xf numFmtId="166" fontId="13" fillId="2" borderId="6" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="표준" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;
}

function fillRange(
	cells: Record<number, CellSpec>,
	startCol: number,
	endCol: number,
	style: number,
): void {
	for (let c = startCol; c <= endCol; c++) {
		if (!cells[c]) {
			cells[c] = { t: "e", s: style };
		}
	}
}

function getManufacturerOrder(mfg: string): number {
	const idx = (MANUFACTURERS as readonly string[]).indexOf(mfg);
	return idx === -1 ? 999 : idx;
}

/** Estimate row height cleanly when item name or basis wraps */
function estimateRowHeight(name: string, basis: string): number {
	const nameLines = Math.ceil((name.length || 1) / 30);
	const basisLines = Math.ceil((basis.length || 1) / 22);
	const maxLines = Math.max(1, nameLines, basisLines);
	return Math.min(48, Math.max(22, maxLines * 14.5 + 7));
}

export function downloadContractsXlsx(
	items: ConsumableItem[],
	plan: HandoverPlanState,
): void {
	const dateTag = new Date().toISOString().slice(0, 10);

	// 1. Filter selected items & sort by manufacturer group order -> partNumber (HSKorea/YSI) / id
	const selectedRaw = items
		.filter(
			(item) => plan.entries[item.id]?.selected && !isDiscontinuedItem(item),
		)
		.sort((a, b) => {
			const mDiff =
				getManufacturerOrder(a.manufacturer) -
				getManufacturerOrder(b.manufacturer);
			if (mDiff !== 0) return mDiff;
			if (
				(a.manufacturer === "HSKorea" || a.manufacturer === "YSI") &&
				a.manufacturer === b.manufacturer
			) {
				const pnA = a.partNumber?.trim() || "";
				const pnB = b.partNumber?.trim() || "";
				if (pnA && !pnB) return -1;
				if (!pnA && pnB) return 1;
				if (pnA && pnB) {
					const cmp = pnA.localeCompare(pnB, "en", { numeric: true });
					if (cmp !== 0) return cmp;
				}
			}
			return a.id - b.id;
		});

	// Group by manufacturer while preserving order
	const groups: {
		manufacturer: string;
		rows: {
			item: ConsumableItem;
			qty: number;
			price: number | null;
			lineTotal: number;
			basis: string;
		}[];
	}[] = [];

	let totalSupplyWon = 0;

	for (const item of selectedRaw) {
		const entry = plan.entries[item.id];
		if (!entry) continue;

		const qty = entry.qty ?? parseBaseQty(item.baseQty);
		const { price } = resolveUnitPrice(item, entry);
		const lineTotal = price !== null ? price * qty : 0;
		totalSupplyWon += lineTotal;

		let grp = groups[groups.length - 1];
		if (!grp || grp.manufacturer !== item.manufacturer) {
			grp = { manufacturer: item.manufacturer, rows: [] };
			groups.push(grp);
		}
		grp.rows.push({
			item,
			qty,
			price,
			lineTotal,
			basis: entry.basis?.trim() || "",
		});
	}

	const totalVatWon = Math.round(totalSupplyWon * 0.1);
	const totalWithVatWon = totalSupplyWon + totalVatWon;

	// Columns:
	// A(1): margin | B(2): 연번 | C(3): 제조사 | D(4): 적용장비 | E(5): 부품코드(P/N)
	// F(6): 품명 | G(7): 단위 | H(8): 수량 | I(9): 적용단가(원) | J(10): 금액(VAT별도) | K(11): 산출근거
	const rows: RowSpec[] = [];
	const merges: string[] = [];

	// Row 1: Table Header
	const headerRowNum = 1;
	const headers = [
		"연번",
		"제조사",
		"적용장비",
		"부품코드(P/N)",
		"품명",
		"단위",
		"수량",
		"적용단가(원)",
		"금액(VAT별도)",
		"산출근거",
	];
	const thCells: Record<number, CellSpec> = {};
	headers.forEach((h, i) => {
		thCells[i + 2] = { t: "s", v: h, s: S.TH };
	});
	rows.push({ cells: thCells, ht: 28 });

	// Data Rows + Manufacturer Subtotals
	const subtotalRowNums: number[] = [];
	let seq = 1;

	for (const grp of groups) {
		const grpStartRow = rows.length + 1;
		let grpSum = 0;

		grp.rows.forEach((row, idx) => {
			const rNum = rows.length + 1;
			const z = idx % 2 === 1;
			grpSum += row.lineTotal;

			rows.push({
				ht: estimateRowHeight(row.item.name, row.basis),
				cells: {
					2: { t: "n", v: seq++, s: z ? S.TD_Z_NUM_C : S.TD_NUM_C },
					3: {
						t: "s",
						v: row.item.manufacturer,
						s: z ? S.TD_Z_BOLD_L : S.TD_BOLD_L,
					},
					4: { t: "s", v: row.item.model, s: z ? S.TD_Z_L : S.TD_L },
					5: { t: "s", v: row.item.partNumber, s: z ? S.TD_Z_C : S.TD_C },
					6: { t: "s", v: row.item.name, s: z ? S.TD_Z_L : S.TD_L },
					7: { t: "s", v: row.item.unit, s: z ? S.TD_Z_C : S.TD_C },
					8: { t: "n", v: row.qty, s: z ? S.TD_Z_NUM_R : S.TD_NUM_R },
					9:
						row.price !== null
							? { t: "n", v: row.price, s: z ? S.TD_Z_NUM_R : S.TD_NUM_R }
							: { t: "s", v: "-", s: S.BADGE_WARN },
					10:
						row.price !== null
							? {
									t: "f",
									f: `H${rNum}*I${rNum}`,
									v: row.lineTotal,
									s: z ? S.TD_Z_BOLD_R : S.TD_BOLD_R,
								}
							: { t: "s", v: "-", s: z ? S.TD_Z_C : S.TD_C },
					11: { t: "s", v: row.basis, s: z ? S.TD_Z_L : S.TD_L },
				},
			});
		});

		const grpEndRow = rows.length;
		const subR = rows.length + 1;
		subtotalRowNums.push(subR);

		const subCells: Record<number, CellSpec> = {
			2: {
				t: "s",
				v: `${grp.manufacturer} 소계 (${grp.rows.length}종)`,
				s: S.SUB_LABEL,
			},
			10: {
				t: "f",
				f: `SUM(J${grpStartRow}:J${grpEndRow})`,
				v: grpSum,
				s: S.SUB_NUM,
			},
			11: { t: "e", s: S.SUB_EMPTY },
		};
		fillRange(subCells, 2, 9, S.SUB_LABEL);
		rows.push({ cells: subCells, ht: 23 });
		merges.push(`B${subR}:I${subR}`);
	}

	const lastDataRowNum = rows.length;

	// Grand Total Block (3 rows)
	const supplyRowNum = rows.length + 1;
	const supplyFormula =
		subtotalRowNums.length > 0
			? subtotalRowNums.map((r) => `J${r}`).join("+")
			: "0";

	const supplyCells: Record<number, CellSpec> = {
		2: { t: "s", v: "공급가액 합계 (VAT 별도)", s: S.TOT_LABEL },
		10: {
			t: "f",
			f: supplyFormula,
			v: totalSupplyWon,
			s: S.TOT_NUM,
		},
		11: { t: "e", s: S.TOT_LABEL },
	};
	fillRange(supplyCells, 2, 9, S.TOT_LABEL);
	rows.push({ cells: supplyCells, ht: 26 });
	merges.push(`B${supplyRowNum}:I${supplyRowNum}`);

	const vatRowNum = rows.length + 1;
	const vatCells: Record<number, CellSpec> = {
		2: { t: "s", v: "부가가치세 (10%)", s: S.VAT_LABEL },
		10: {
			t: "f",
			f: `ROUND(J${supplyRowNum}*0.1,0)`,
			v: totalVatWon,
			s: S.VAT_NUM,
		},
		11: { t: "e", s: S.VAT_LABEL },
	};
	fillRange(vatCells, 2, 9, S.VAT_LABEL);
	rows.push({ cells: vatCells, ht: 23 });
	merges.push(`B${vatRowNum}:I${vatRowNum}`);

	const grandRowNum = rows.length + 1;
	const grandCells: Record<number, CellSpec> = {
		2: { t: "s", v: "총  합  계 (VAT 포함)", s: S.GRAND_LABEL },
		10: {
			t: "f",
			f: `J${supplyRowNum}+J${vatRowNum}`,
			v: totalWithVatWon,
			s: S.GRAND_NUM,
		},
		11: { t: "e", s: S.GRAND_LABEL },
	};
	fillRange(grandCells, 2, 9, S.GRAND_LABEL);
	rows.push({ cells: grandCells, ht: 29 });
	merges.push(`B${grandRowNum}:I${grandRowNum}`);

	// Build Worksheet XML
	const colWidths = [2.5, 7, 14, 22, 17, 36, 8.5, 10, 16, 18, 28];
	const colsXml = colWidths
		.map(
			(w, idx) =>
				`<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`,
		)
		.join("");

	const rowsXml = rows
		.map((row, idx) => {
			const rNum = idx + 1;
			const colKeys = Object.keys(row.cells)
				.map(Number)
				.sort((a, b) => a - b);
			if (colKeys.length === 0 && !row.ht) return "";

			const htAttr = row.ht ? ` ht="${row.ht}" customHeight="1"` : "";
			const cellsXml = colKeys
				.map((cNum) => {
					const cell = row.cells[cNum];
					if (!cell) return "";
					const ref = `${colLetter(cNum)}${rNum}`;
					if (cell.t === "e") return `<c r="${ref}" s="${cell.s}"/>`;
					if (cell.t === "n")
						return `<c r="${ref}" s="${cell.s}"><v>${cell.v}</v></c>`;
					if (cell.t === "f") {
						const vTag = cell.v !== undefined ? `<v>${cell.v}</v>` : "";
						return `<c r="${ref}" s="${cell.s}"><f>${escapeXml(cell.f)}</f>${vTag}</c>`;
					}
					return `<c r="${ref}" t="inlineStr" s="${cell.s}"><is><t xml:space="preserve">${escapeXml(cell.v)}</t></is></c>`;
				})
				.join("");

			return `<row r="${rNum}"${htAttr}>${cellsXml}</row>`;
		})
		.filter(Boolean)
		.join("\n    ");

	const mergeXml = `<mergeCells count="${merges.length}">${merges
		.map((ref) => `<mergeCell ref="${ref}"/>`)
		.join("")}</mergeCells>`;

	const autoFilterRef = `B${headerRowNum}:K${Math.max(headerRowNum, lastDataRowNum)}`;

	const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetPr>
    <tabColor rgb="FF1B365D"/>
    <pageSetUpPr fitToPage="1"/>
  </sheetPr>
  <sheetViews>
    <sheetView tabSelected="1" showGridLines="0" zoomScaleNormal="95" workbookViewId="0">
      <pane ySplit="${headerRowNum}" topLeftCell="A${headerRowNum + 1}" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>
    ${rowsXml}
  </sheetData>
  <autoFilter ref="${autoFilterRef}"/>
  ${mergeXml}
  <pageMargins left="0.35" right="0.35" top="0.45" bottom="0.45" header="0.25" footer="0.25"/>
  <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

	const files: Record<string, Uint8Array> = {
		"[Content_Types].xml":
			fflate.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`),
		"_rels/.rels":
			fflate.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
		"xl/workbook.xml":
			fflate.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="산출내역서" sheetId="1" r:id="rId1"/>
  </sheets>
  <definedNames>
    <definedName name="_xlnm.Print_Titles" localSheetId="0">'산출내역서'!$1:$1</definedName>
  </definedNames>
</workbook>`),
		"xl/_rels/workbook.xml.rels":
			fflate.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
		"xl/styles.xml": fflate.strToU8(buildStylesXml()),
		"xl/worksheets/sheet1.xml": fflate.strToU8(sheetXml),
	};

	const zipped = fflate.zipSync(files, { level: 6 });
	const blob = new Blob([zipped.buffer as ArrayBuffer], {
		type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	});
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = `소모품_구매계약_산출내역서_${dateTag}.xlsx`;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	URL.revokeObjectURL(url);
}

/** 규격서(.xlsx) 다운로드 — 선정된 품목을 제조사별 시트로 분리 (품명/P/N · 세부사양 · 사진 · 내구연한) */
export function downloadSpecXlsx(
	items: ConsumableItem[],
	plan: HandoverPlanState,
): void {
	const dateTag = new Date().toISOString().slice(0, 10);

	const selectedRaw = items
		.filter(
			(item) => plan.entries[item.id]?.selected && !isDiscontinuedItem(item),
		)
		.sort((a, b) => {
			const mDiff =
				getManufacturerOrder(a.manufacturer) -
				getManufacturerOrder(b.manufacturer);
			if (mDiff !== 0) return mDiff;
			if (
				(a.manufacturer === "HSKorea" || a.manufacturer === "YSI") &&
				a.manufacturer === b.manufacturer
			) {
				const pnA = a.partNumber?.trim() || "";
				const pnB = b.partNumber?.trim() || "";
				if (pnA && !pnB) return -1;
				if (!pnA && pnB) return 1;
				if (pnA && pnB) {
					const cmp = pnA.localeCompare(pnB, "en", { numeric: true });
					if (cmp !== 0) return cmp;
				}
			}
			return a.id - b.id;
		});

	const groups: { manufacturer: string; items: ConsumableItem[] }[] = [];
	for (const item of selectedRaw) {
		let grp = groups[groups.length - 1];
		if (!grp || grp.manufacturer !== item.manufacturer) {
			grp = { manufacturer: item.manufacturer, items: [] };
			groups.push(grp);
		}
		grp.items.push(item);
	}

	if (groups.length === 0) {
		groups.push({ manufacturer: "규격서", items: [] });
	}

	const sheetEntries: { name: string; xml: string }[] = groups.map((grp) => {
		const safeName = grp.manufacturer.replace(/[\\/?*[\]:]/g, "_").slice(0, 31);
		const models = Array.from(
			new Set(grp.items.map((i) => i.model.trim()).filter(Boolean)),
		).join(", ");

		const rows: RowSpec[] = [];
		const merges: string[] = [];

		// Row 1: Top margin
		rows.push({ cells: {}, ht: 8 });

		// Row 2: Title Banner (B2:E2)
		const r2: Record<number, CellSpec> = {
			2: {
				t: "s",
				v: `${grp.manufacturer} 측정장비 소모품 규격서`,
				s: S.TITLE_BANNER,
			},
		};
		fillRange(r2, 2, 5, S.TITLE_BANNER);
		rows.push({ cells: r2, ht: 32 });
		merges.push("B2:E2");

		// Row 3: Meta Bar (B3:E3)
		const r3: Record<number, CellSpec> = {
			2: {
				t: "s",
				v: `제조사: ${grp.manufacturer}   ·   적용모델: ${models || "-"}   ·   품목수: ${grp.items.length}종   ·   작성일: ${dateTag}`,
				s: S.SUBTITLE_BAR,
			},
		};
		fillRange(r3, 2, 5, S.SUBTITLE_BAR);
		rows.push({ cells: r3, ht: 21 });
		merges.push("B3:E3");

		// Row 4: Spacer
		rows.push({ cells: {}, ht: 8 });

		// Row 5: Table Header (B5:E5)
		rows.push({
			ht: 26,
			cells: {
				2: { t: "s", v: "부품코드(P/N)", s: S.TH },
				3: { t: "s", v: "품명", s: S.TH },
				4: { t: "s", v: "세부 사양", s: S.TH },
				5: { t: "s", v: "내구연한", s: S.TH },
			},
		});

		// Data rows
		grp.items.forEach((item, idx) => {
			const z = idx % 2 === 1;
			const specText = item.spec?.trim() || "-";
			const needsTwoLines =
				item.name.length > 48 ||
				specText.length > 72 ||
				specText.includes("\n");
			const rowHt = needsTwoLines ? 34 : 23;

			rows.push({
				ht: rowHt,
				cells: {
					2: {
						t: "s",
						v: item.partNumber?.trim() || "-",
						s: z ? S.TD_Z_C : S.TD_C,
					},
					3: {
						t: "s",
						v: item.name,
						s: z ? S.TD_Z_BOLD_L : S.TD_BOLD_L,
					},
					4: {
						t: "s",
						v: specText,
						s: z ? S.TD_Z_L : S.TD_L,
					},
					5: {
						t: "s",
						v: item.cycle?.trim() || "-",
						s: z ? S.TD_Z_C : S.TD_C,
					},
				},
			});
		});

		const colWidths = [2.5, 18, 44, 64, 12];
		const colsXml = colWidths
			.map(
				(w, idx) =>
					`<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`,
			)
			.join("");

		const rowsXml = rows
			.map((row, idx) => {
				const rNum = idx + 1;
				const colKeys = Object.keys(row.cells)
					.map(Number)
					.sort((a, b) => a - b);
				if (colKeys.length === 0 && !row.ht) return "";
				const htAttr = row.ht ? ` ht="${row.ht}" customHeight="1"` : "";
				const cellsXml = colKeys
					.map((cNum) => {
						const cell = row.cells[cNum];
						if (!cell) return "";
						const ref = `${colLetter(cNum)}${rNum}`;
						if (cell.t === "e") return `<c r="${ref}" s="${cell.s}"/>`;
						if (cell.t === "n")
							return `<c r="${ref}" s="${cell.s}"><v>${cell.v}</v></c>`;
						if (cell.t === "f") {
							const vTag = cell.v !== undefined ? `<v>${cell.v}</v>` : "";
							return `<c r="${ref}" s="${cell.s}"><f>${escapeXml(cell.f)}</f>${vTag}</c>`;
						}
						return `<c r="${ref}" t="inlineStr" s="${cell.s}"><is><t xml:space="preserve">${escapeXml(cell.v)}</t></is></c>`;
					})
					.join("");
				return `<row r="${rNum}"${htAttr}>${cellsXml}</row>`;
			})
			.filter(Boolean)
			.join("\n    ");

		const mergeXml = `<mergeCells count="${merges.length}">${merges
			.map((ref) => `<mergeCell ref="${ref}"/>`)
			.join("")}</mergeCells>`;

		const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetPr>
    <tabColor rgb="FF1B365D"/>
    <pageSetUpPr fitToPage="1"/>
  </sheetPr>
  <sheetViews>
    <sheetView showGridLines="0" zoomScaleNormal="95" workbookViewId="0">
      <pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  <cols>${colsXml}</cols>
  <sheetData>
    ${rowsXml}
  </sheetData>
  ${mergeXml}
  <pageMargins left="0.35" right="0.35" top="0.45" bottom="0.45" header="0.25" footer="0.25"/>
  <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

		return { name: safeName, xml };
	});

	const overrideXml = sheetEntries
		.map(
			(_, i) =>
				`  <Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
		)
		.join("\n");

	const sheetsXml = sheetEntries
		.map(
			(s, i) =>
				`    <sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
		)
		.join("\n");

	const printTitlesXml = sheetEntries
		.map(
			(s, i) =>
				`    <definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${escapeXml(s.name)}'!$5:$5</definedName>`,
		)
		.join("\n");

	const relsXml = [
		...sheetEntries.map(
			(_, i) =>
				`  <Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
		),
		`  <Relationship Id="rId${sheetEntries.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`,
	].join("\n");

	const files: Record<string, Uint8Array> = {
		"[Content_Types].xml":
			fflate.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${overrideXml}
</Types>`),
		"_rels/.rels":
			fflate.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
		"xl/workbook.xml":
			fflate.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
${sheetsXml}
  </sheets>
  <definedNames>
${printTitlesXml}
  </definedNames>
</workbook>`),
		"xl/_rels/workbook.xml.rels":
			fflate.strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${relsXml}
</Relationships>`),
		"xl/styles.xml": fflate.strToU8(buildStylesXml()),
	};

	sheetEntries.forEach((s, i) => {
		files[`xl/worksheets/sheet${i + 1}.xml`] = fflate.strToU8(s.xml);
	});

	const zipped = fflate.zipSync(files, { level: 6 });
	const blob = new Blob([zipped.buffer as ArrayBuffer], {
		type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	});
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	a.href = url;
	a.download = `소모품_구매계약_규격서_${dateTag}.xlsx`;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	URL.revokeObjectURL(url);
}

export function exportHandoverJson(plan: HandoverPlanState): void {
	const payload = JSON.stringify(
		{
			...plan,
			updatedAt: new Date().toISOString(),
		},
		null,
		2,
	);
	const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
	const url = URL.createObjectURL(blob);
	const a = document.createElement("a");
	const dateTag = new Date().toISOString().slice(0, 10);
	a.href = url;
	a.download = `소모품_인수인계_작업본_${dateTag}.json`;
	document.body.appendChild(a);
	a.click();
	document.body.removeChild(a);
	URL.revokeObjectURL(url);
}
