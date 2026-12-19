"use client";

import { Check, Copy, Download, FileText, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

interface SpecConfig {
	contractYear: string;
	itemName: string;
	isUnitPrice: boolean;
	isBid: boolean;
	itemCode: string;
	endDate: string;
	lumpSumDays: string;
	isReagent: boolean;
}

const DEFAULT_PLACE =
	"한국환경공단 수도권동부환경본부 유역관리부 출장준비실 [경기도 성남시 분당구 장미로 42 리더스빌딩 6층, 변동가능]";

interface ContractPreset {
	id: string;
	label: string;
	itemName: string;
	itemCode: string;
	isUnitPrice: boolean;
	isBid: boolean;
	isReagent: boolean;
}

const CONTRACT_PRESETS: readonly ContractPreset[] = [
	{
		id: "general",
		label: "일반항목",
		itemName: "일반항목 소모품",
		itemCode: "4111331901",
		isUnitPrice: true,
		isBid: true,
		isReagent: false,
	},
	{
		id: "analysis",
		label: "분석항목",
		itemName: "분석항목 소모품",
		itemCode: "4111331902",
		isUnitPrice: true,
		isBid: true,
		isReagent: false,
	},
	{
		id: "toc",
		label: "총유기탄소",
		itemName: "총유기탄소 소모품",
		itemCode: "4111331501",
		isUnitPrice: true,
		isBid: true,
		isReagent: false,
	},
	{
		id: "reagent",
		label: "제조시약",
		itemName: "제조시약",
		itemCode: "",
		isUnitPrice: true,
		isBid: true,
		isReagent: true,
	},
	{
		id: "easychem",
		label: "생물감시장치(easychem)",
		itemName: "생물감시장치(easychem) 소모품",
		itemCode: "4111331901",
		isUnitPrice: true,
		isBid: false,
		isReagent: false,
	},
	{
		id: "itox",
		label: "생물감시장치(iTOX)",
		itemName: "생물감시장치(iTOX) 소모품",
		itemCode: "4111331901",
		isUnitPrice: true,
		isBid: false,
		isReagent: false,
	},
];

function createInitialConfig(): SpecConfig {
	return {
		contractYear: "2027",
		itemName: "일반항목 소모품",
		isUnitPrice: true,
		isBid: true,
		itemCode: "4111331901",
		endDate: "2027년 11월 30일",
		lumpSumDays: "30",
		isReagent: false,
	};
}

function withObjectParticle(word: string): string {
	const trimmed = word.trim();
	if (!trimmed) return "";
	const lastChar = trimmed.charCodeAt(trimmed.length - 1);
	if (lastChar >= 0xac00 && lastChar <= 0xd7a3) {
		const hasBatchim = (lastChar - 0xac00) % 28 !== 0;
		return `${trimmed}${hasBatchim ? "을" : "를"}`;
	}
	return `${trimmed}을(를)`;
}

function buildSpecDocument(cfg: SpecConfig): string {
	const name = cfg.itemName.trim() || "[품목명 입력]";
	const yearClean = cfg.contractYear.trim().replace(/년$/, "");
	const contractTitle = `${yearClean ? `${yearClean}년 ` : ""}한강수계 수질자동측정망 ${name} 구매`;
	const contractType = cfg.isUnitPrice ? "단가계약" : "총액계약";
	const splitAllowed = cfg.isUnitPrice
		? "가능 (납품요청 건별 분할납품)"
		: "불가 (일괄납품)";
	const periodText = cfg.isUnitPrice
		? `계약 체결일로부터 ${cfg.endDate || "2027년 11월 30일"}까지`
		: `계약 후 ${cfg.lumpSumDays || "30"}일 이내`;
	const deliveryDays = cfg.isReagent ? "7일" : "14일";
	const delayNoticeDays = cfg.isReagent ? "3일" : "7일";

	const itemCodes = cfg.itemCode
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);

	const overviewLines = [
		`■ 건    명: ${contractTitle}`,
		...(cfg.isBid && itemCodes.length > 0
			? [
					`■ 세부품명번호: ${itemCodes.join(", ")}`,
					`■ 입찰참가자격: 상기 세부품명번호를 ${itemCodes.length > 1 ? "모두 " : ""}공급물품으로 입찰참가자격 등록한 업체 (세부 사항은 입찰공고서 참조)`,
				]
			: []),
		`■ 계약형태: ${contractType} / 분할납품: ${splitAllowed}`,
		`■ 계약기간(납품기한): ${periodText}`,
		`■ 인도조건: 납품장소도 (${DEFAULT_PLACE})`,
		`■ 하자보증기간: 납품(검사완료)일로부터 1년`,
	];

	const art2Parts: string[] = [
		cfg.isReagent
			? `① 운영에 필요한 물품의 예정수량 및 제조 기준은 별첨하는 물품내역서 및 시약제조법과 같다.`
			: `① 운영에 필요한 물품의 규격 및 예정수량은 별첨하는 규격서 및 물품내역서와 같다.`,
		cfg.isReagent
			? `② 본 물품은 기존 설치·운영 중인 수질자동측정기의 정상 가동 및 정도관리 유지를 위한 제조시약으로서, 시약제조법에 명시된 조성 및 농도 기준에 적합하게 제조하여 납품하여야 한다.`
			: `② 본 물품은 기존 설치·운영 중인 수질자동측정기의 정상 가동 및 정도관리 유지를 위한 전용 소모품으로서, 제조사 정품 또는 기존 장비와 100% 호환·성능이 입증된 동등 이상품으로 납품하여야 한다. 다만, 호환품을 납품하고자 하는 경우에는 사전에 발주부서의 호환성 확인을 받아야 한다.`,
		cfg.isReagent
			? `③ 제조시약은 납품 직전에 제조한 최신 제조품으로 납품하여야 한다.`
			: `③ 유효기간이 있는 물품은 납품일 기준 잔여 유효기간이 최소 6개월 이상인 최신 제조품으로 납품하여야 한다.`,
	];

	if (cfg.isUnitPrice) {
		art2Parts.push(
			`④ 본 계약은 단가계약으로서 물품내역서상 수량은 예정수량이며, 실제 구매수량은 발주부서의 측정기기 운영 여건에 따라 증감될 수 있다. 발주부서는 총 계약금액 범위 내에서 품목별 수량을 조정하여 발주할 수 있으며, 총 계약금액을 초과하거나 계약내용의 변경이 필요한 경우에는 관련 법령에 따라 상호 협의하여 변경계약을 체결한다.`,
		);
	} else {
		art2Parts.push(
			`④ 본 계약은 총액계약으로서, 계약상대자는 계약 후 ${cfg.lumpSumDays || "30"}일 이내에 계약 물품 전량을 일괄 납품하여야 한다.`,
		);
	}

	if (cfg.isReagent) {
		art2Parts.push(
			`⑤ 시약은 매월 납품을 원칙으로 하며, 납품 시 기존 빈통을 수거하여야 한다.`,
			`⑥ 유해화학물질이 포함된 경우 「화학물질관리법」에 따른 적합한 운반자를 지정하여 납품하여야 하며, 관련 증빙서류를 운반 3일 전까지 발주부서에 제출하여야 한다.`,
			`⑦ 시약 제조는 「수질자동측정망 측정기기 시약제조법」을 따르며, 원시약은 특급(GR) 이상을 사용하여야 한다. 다만, 국내 수급상 특급(GR) 등급이 유통되지 않는 품목은 발주부서와 사전 협의하여 1급(EP) 이상으로 대체할 수 있다. 표준용액 납품 시 시험성적서(COA)를 제출하여야 한다.`,
		);
	}

	const art3Parts: string[] = [
		`① 인도조건은 납품장소도로 하며, 계약상대자는 발주부서가 지정한 장소(${DEFAULT_PLACE})에 납품하여야 한다.`,
		`② 계약상대자는 납품 시 물품이 봉인 또는 안전하게 포장된 상태로 인도하여야 하며, 납품 물품에 대한 거래명세서를 제출하여야 한다.`,
	];
	if (cfg.isReagent) {
		art3Parts.push(
			`③ 납품 용기는 측정기기별로 구별될 수 있도록 표기하고, 용기 옆면에 GHS 경고표지(제품명, 제조일자, 유효기간, 취급주의사항 등)를 부착하여야 하며, 최초 납품 시(또는 내용 변경 시) 물질안전보건자료(MSDS)를 발주부서에 제출하여야 한다.`,
		);
	}
	art3Parts.push(
		`${cfg.isReagent ? "④" : "③"} ${
			cfg.isUnitPrice
				? `발주부서의 납품 요청 시 계약상대자는 특별한 사유가 없는 한 요청일로부터 ${deliveryDays} 이내에 납품하여야 하며, 부득이한 지연이 예상될 경우 납품기한 ${delayNoticeDays} 전까지 사유 및 납품예정일을 서면 또는 유선으로 통보하여 발주부서의 승인을 받아야 한다.`
				: `계약상대자는 납품기한 내에 납품을 완료하여야 하며, 부득이한 지연이 예상될 경우 납품기한 7일 전까지 사유 및 납품예정일을 통보하여 발주부서의 승인을 받아야 한다.`
		}`,
		`${cfg.isReagent ? "⑤" : "④"} 발주부서는 계약상대자로부터 서면 검사요청을 받은 날로부터 14일 이내에 검사를 완료하고 그 결과를 통지한다. 물품에 이상이 있거나 규격에 미달한 경우 계약상대자는 즉시 반품 및 교환 조치하여야 한다.`,
	);

	const art4Parts: string[] = [
		`① 하자보증기간은 납품(검사완료)일로부터 1년으로 한다. 다만, 유효기간이 1년 미만인 물품은 해당 유효기간까지로 하며, 계약상대자는 규격서에 기재된 관리방법에 따라 보관된 물품에 대하여 보증기간 동안 품질을 보증하여야 한다.`,
		cfg.isReagent
			? `② 납품 시약의 순도 이상 등 계약상대자의 귀책사유로 측정기기에 이상이 발생한 경우, 계약상대자는 수리비, 출장비 및 타기관 실험 의뢰비용 등 실비 손해를 배상하여야 한다.`
			: `② 납품 물품의 결함 등 계약상대자의 귀책사유로 측정기기에 이상이 발생한 경우, 계약상대자는 수리비 및 이에 수반되는 출장비 등 실비 손해를 배상하여야 한다.`,
	];

	const art5Parts: string[] = [
		`① 발주부서는 ${cfg.isUnitPrice ? "분할 " : ""}납품 물품의 검사를 완료하고 이상이 없는 경우, 계약상대자의 대가 청구를 받은 날로부터 5일 이내(공휴일 및 토요일 제외)에 납품 수량에 계약단가를 곱한 금액을 계약상대자가 지정하는 계좌로 지급한다.`,
		`② 계약상대자는 대가 청구 시 「고용산재보험료징수법」, 「국민연금법」, 「국세징수법」 등 관련 법령에 따라 4대 사회보험료 완납증명서 및 국세·지방세 납세증명서(유효기간 내 서류) 등 발주부서가 요청하는 지출 증빙서류를 제출하여야 한다.`,
	];

	const art6Base = `계약상대자는 물품의 운반·하역 및 납품 과정에서 「산업안전보건법」 등 관련 법령에 따른 안전조치를 철저히 이행하여야 하며, 계약상대자의 귀책사유로 발생한 안전사고에 대해서는 민·형사상 책임을 진다.`;
	const art6Parts: string[] = cfg.isReagent
		? [
				`① ${art6Base}`,
				`② 계약상대자는 「산업안전보건법」 제36조, 고용노동부 「사업장 위험성평가에 관한 지침」 및 공단 「물품구매(제조)계약 특수조건」 제7조제4항에 따라 납품·하역·운반 과정의 유해·위험요인 파악, 위험성 결정 및 감소대책이 포함된 위험성평가 결과서를 납품 착수 전까지 발주부서에 제출하여야 하며, 발주부서의 시정·보완 요구가 있는 경우 이를 반영하여 필요한 조치를 이행하여야 한다.`,
			]
		: [art6Base];

	return [
		`${contractTitle} 과업내용서`,
		``,
		`[물품구매 개요]`,
		...overviewLines,
		``,
		`제1조【적용】`,
		`본 과업내용서는 한국환경공단 수도권동부환경본부(이하 “발주부서”라 한다)와 물품공급업체(이하 “계약상대자”라 한다) 간에 체결되는 ${contractTitle} 계약에 적용한다.`,
		``,
		`제2조【목적】`,
		`본 과업내용서는 한강수계 수질자동측정망 측정기기 운영에 필요한 ${withObjectParticle(name)} 규격에 맞게 원활히 납품받아 측정망을 안정적으로 운영하는 것을 목적으로 한다.`,
		``,
		`제3조【계약상대자의 의무】`,
		`① 계약상대자는 발주부서와 사전협의 후 규격서 및 물품내역서에 적합한 제품을 납품하여야 한다.`,
		cfg.isReagent
			? `② 계약상대자는 원재료 수급 차질, 제조 지연 등 납품에 지장을 초래할 사유가 발생한 경우 즉시 발주부서에 서면으로 보고하고, 대체품 납품 등 조치방안에 대하여 발주부서의 승인을 받아야 한다.`
			: `② 계약상대자는 제조사 단종, 수입 지연 등 납품에 지장을 초래할 사유가 발생한 경우 즉시 발주부서에 서면으로 보고하고, 대체품 납품 등 조치방안에 대하여 발주부서의 승인을 받아야 한다.`,
		``,
		`제4조【계약기간】`,
		`계약기간(납품기한)은 ${periodText}로 한다.`,
		``,
		`제5조【제품 규격 및 수량】`,
		...art2Parts,
		``,
		`제6조【물품의 납품 및 검사】`,
		...art3Parts,
		``,
		`제7조【하자보증 및 배상책임】`,
		...art4Parts,
		``,
		`제8조【대가의 지급】`,
		...art5Parts,
		``,
		`제9조【안전관리】`,
		...art6Parts,
		``,
		`제10조【기밀유지】`,
		`계약상대자는 본 과업 수행과 관련하여 취득한 발주부서의 업무상 기밀사항을 제3자에게 누설하여서는 아니 되며, 위반 시 이로 인한 손해를 배상하여야 한다.`,
		``,
		`제11조【기타사항】`,
		`본 과업내용서의 해석에 이견이 있거나 명시되지 아니한 사항은 발주부서와 계약상대자가 상호 협의하여 결정하며, 그 외 계약의 해지·지체상금·보증금 등 일반 사항은 「국가를 당사자로 하는 계약에 관한 법률」, 계약예규 「물품구매(제조)계약 일반조건」 및 공단 「물품구매(제조)계약 특수조건」에 따른다.`,
	].join("\n");
}

export default function SpecTemplateTab() {
	const [cfg, setCfg] = useState<SpecConfig>(createInitialConfig);
	const [copied, setCopied] = useState(false);

	const docText = useMemo(() => buildSpecDocument(cfg), [cfg]);

	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(docText);
			setCopied(true);
			toast.success("과업내용서 전문이 클립보드에 복사되었습니다.");
			setTimeout(() => setCopied(false), 1800);
		} catch {
			toast.error("클립보드 복사에 실패했습니다.");
		}
	};

	const handleDownloadTxt = () => {
		const blob = new Blob([docText], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		const safeName = (cfg.itemName.trim() || "물품구매").replace(
			/[\\/:*?"<>|]/g,
			"_",
		);
		const dateTag = new Date().toISOString().slice(0, 10);
		a.href = url;
		a.download = `과업내용서_${safeName}_${dateTag}.txt`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
	};

	return (
		<div className="space-y-4">
			{/* 상단: 과업내용서 설정 (상단 고정) */}
			<section className="sticky top-2 z-20 rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white/95 dark:bg-[#111115]/95 backdrop-blur-md p-5 shadow-md space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] dark:border-[#222228] pb-3.5">
					<div className="flex items-center gap-2.5">
						<span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563eb]/15 text-[#2563eb] dark:text-[#60a5fa] shrink-0">
							<FileText size={15} />
						</span>
						<h2 className="text-base font-extrabold tracking-tight text-[#0f172a] dark:text-white break-keep">
							과업내용서 템플릿
						</h2>
						<span className="rounded-md bg-[#f1f5f9] dark:bg-[#16161c] px-2 py-0.5 text-[11px] font-semibold text-[#64748b] dark:text-[#a1a1aa]">
							조달 표준 · 11개 조항
						</span>
					</div>
					<button
						type="button"
						onClick={() => setCfg(createInitialConfig())}
						className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#16161c] px-2.5 text-xs font-semibold text-[#64748b] dark:text-[#a1a1aa] hover:text-[#0f172a] dark:hover:text-white transition-colors whitespace-nowrap"
					>
						<RotateCcw size={13} />
						<span>초기화</span>
					</button>
				</div>

				{/* 계약명 선택 */}
				<div className="flex flex-wrap items-center gap-1.5">
					<span className="mr-1 text-[11px] font-bold text-[#475569] dark:text-[#a1a1aa] whitespace-nowrap">
						계약명 선택
					</span>
					{CONTRACT_PRESETS.map((preset) => {
						const active = cfg.itemName === preset.itemName;
						return (
							<button
								key={preset.id}
								type="button"
								onClick={() =>
									setCfg((prev) => ({
										...prev,
										itemName: preset.itemName,
										itemCode: preset.itemCode,
										isUnitPrice: preset.isUnitPrice,
										isBid: preset.isBid,
										isReagent: preset.isReagent,
									}))
								}
								className={`h-8 rounded-lg border px-3 text-xs font-bold transition-colors whitespace-nowrap ${
									active
										? "border-[#2563eb] bg-[#2563eb] text-white shadow-xs"
										: "border-[#cbd5e1] dark:border-[#27272a] bg-[#f8fafc] dark:bg-[#16161c] text-[#475569] dark:text-[#d4d4d8] hover:border-[#2563eb]/50 hover:text-[#0f172a] dark:hover:text-white"
								}`}
							>
								{preset.label}
							</button>
						);
					})}
				</div>

				{/* 동적 설정 입력 폼 */}
				<div className="grid grid-cols-1 lg:grid-cols-12 items-end gap-3 rounded-xl border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] p-4 text-xs">
					<div className="lg:col-span-1 space-y-1.5">
						<div className="flex items-center min-h-5">
							<label
								htmlFor="spec-year"
								className="block text-[11px] font-bold text-[#475569] dark:text-[#a1a1aa] whitespace-nowrap"
							>
								연도
							</label>
						</div>
						<input
							id="spec-year"
							type="text"
							inputMode="numeric"
							value={cfg.contractYear}
							onChange={(e) =>
								setCfg({
									...cfg,
									contractYear: e.target.value.replace(/[^0-9]/g, ""),
								})
							}
							placeholder="2027"
							className="h-8 w-full rounded-lg border border-[#cbd5e1] dark:border-[#27272a] bg-white dark:bg-[#111115] px-2 font-mono text-xs text-center text-[#0f172a] dark:text-white focus:border-[#2563eb] focus:outline-none"
						/>
					</div>

					<div className="lg:col-span-4 space-y-1.5">
						<div className="flex items-center min-h-5">
							<label
								htmlFor="spec-item-name"
								className="block text-[11px] font-bold text-[#475569] dark:text-[#a1a1aa] whitespace-nowrap"
							>
								품목 / 건명
							</label>
						</div>
						<input
							id="spec-item-name"
							type="text"
							value={cfg.itemName}
							onChange={(e) => setCfg({ ...cfg, itemName: e.target.value })}
							placeholder="예: 일반항목 소모품"
							className="h-8 w-full rounded-lg border border-[#cbd5e1] dark:border-[#27272a] bg-white dark:bg-[#111115] px-2.5 text-xs text-[#0f172a] dark:text-white focus:border-[#2563eb] focus:outline-none"
						/>
					</div>

					<div className="lg:col-span-2 space-y-1.5">
						<div className="flex items-center min-h-5">
							<label
								htmlFor="spec-end-date"
								className="block text-[11px] font-bold text-[#475569] dark:text-[#a1a1aa] whitespace-nowrap"
							>
								{cfg.isUnitPrice ? "계약 종료일" : "납품 기한 (계약 후 ○○일)"}
							</label>
						</div>
						{cfg.isUnitPrice ? (
							<input
								id="spec-end-date"
								type="text"
								value={cfg.endDate}
								onChange={(e) => setCfg({ ...cfg, endDate: e.target.value })}
								className="h-8 w-full rounded-lg border border-[#cbd5e1] dark:border-[#27272a] bg-white dark:bg-[#111115] px-2.5 text-xs text-[#0f172a] dark:text-white focus:border-[#2563eb] focus:outline-none"
							/>
						) : (
							<input
								id="spec-end-date"
								type="text"
								inputMode="numeric"
								value={cfg.lumpSumDays}
								onChange={(e) =>
									setCfg({
										...cfg,
										lumpSumDays: e.target.value.replace(/[^0-9]/g, ""),
									})
								}
								className="h-8 w-full rounded-lg border border-[#cbd5e1] dark:border-[#27272a] bg-white dark:bg-[#111115] px-2.5 font-mono text-xs text-[#0f172a] dark:text-white focus:border-[#2563eb] focus:outline-none"
							/>
						)}
					</div>

					<div className="lg:col-span-5 space-y-1.5">
						<div className="flex items-center justify-between gap-2 min-h-5">
							<label
								htmlFor="spec-item-code"
								className="block text-[11px] font-bold text-[#475569] dark:text-[#a1a1aa] whitespace-nowrap"
							>
								세부품명번호
							</label>
							<div className="flex items-center gap-1 flex-wrap">
								{(
									[
										["4111331901", "4111331901(기타)"],
										["4111331902", "4111331902(총질소·총인)"],
										["4111331501", "4111331501(총유기탄소)"],
									] as const
								).map(([code, label]) => {
									const codes = cfg.itemCode
										.split(",")
										.map((s) => s.trim())
										.filter(Boolean);
									const included = codes.includes(code);
									return (
										<button
											key={code}
											type="button"
											onClick={() => {
												const next = included
													? codes.filter((c) => c !== code)
													: [...codes, code];
												setCfg({
													...cfg,
													isBid: true,
													itemCode: next.join(", "),
												});
											}}
											className={`rounded px-1.5 py-0.5 text-[10px] font-bold transition-colors whitespace-nowrap ${
												included
													? "bg-[#2563eb] text-white"
													: "bg-[#2563eb]/10 text-[#2563eb] dark:text-[#60a5fa] hover:bg-[#2563eb]/20"
											}`}
										>
											{label}
										</button>
									);
								})}
							</div>
						</div>
						<input
							id="spec-item-code"
							type="text"
							value={cfg.itemCode}
							disabled={!cfg.isBid}
							onChange={(e) => setCfg({ ...cfg, itemCode: e.target.value })}
							placeholder="예: 4111331901, 4111331902 (쉼표로 복수 입력)"
							className="h-8 w-full rounded-lg border border-[#cbd5e1] dark:border-[#27272a] bg-white dark:bg-[#111115] px-2.5 font-mono text-xs text-[#0f172a] dark:text-white disabled:opacity-45 focus:border-[#2563eb] focus:outline-none"
						/>
					</div>
				</div>
			</section>

			{/* 하단: 실시간 과업내용서 미리보기 & 복사/다운로드 */}
			<section className="rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] p-5 shadow-sm space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] dark:border-[#222228] pb-3">
					<div className="flex items-center gap-2">
						<span className="h-3.5 w-1 rounded-full bg-[#10b981] shrink-0" />
						<h3 className="text-sm font-extrabold text-[#0f172a] dark:text-white break-keep">
							과업내용서 실시간 미리보기
						</h3>
						<span className="text-[11px] text-[#64748b] dark:text-[#a1a1aa]">
							(4대보험 · 국세·지방세 납세증명서 및 대가지급 5일 반영)
						</span>
					</div>
					<div className="flex items-center gap-2">
						<button
							type="button"
							onClick={handleCopy}
							className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] px-3 text-xs font-bold text-white transition-all active:scale-95 whitespace-nowrap"
						>
							{copied ? <Check size={14} /> : <Copy size={14} />}
							<span>{copied ? "복사 완료" : "전문 복사"}</span>
						</button>
						<button
							type="button"
							onClick={handleDownloadTxt}
							className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#16161c] px-3 text-xs font-semibold text-[#334155] dark:text-[#d4d4d8] hover:border-[#2563eb] transition-colors whitespace-nowrap"
						>
							<Download size={14} />
							<span>.txt 저장</span>
						</button>
					</div>
				</div>

				<pre className="whitespace-pre-wrap break-keep rounded-xl border border-[#e2e8f0] dark:border-[#222228] bg-[#f8fafc] dark:bg-[#09090b] p-5 font-sans text-xs leading-6 text-[#0f172a] dark:text-[#e4e4e7]">
					{docText}
				</pre>
			</section>
		</div>
	);
}
