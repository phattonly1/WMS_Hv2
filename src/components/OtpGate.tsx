"use client";

import { ArrowLeft, KeyRound, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";

type GateStatus = "checking" | "verified" | "verify" | "enroll" | "error";

interface OtpGateProps {
	children: ReactNode;
}

export default function OtpGate({ children }: OtpGateProps) {
	const [status, setStatus] = useState<GateStatus>("checking");
	const [factorId, setFactorId] = useState<string>("");
	const [qrCode, setQrCode] = useState<string>("");
	const [secret, setSecret] = useState<string>("");
	const [code, setCode] = useState<string>("");
	const [submitting, setSubmitting] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string>("");

	const initMfa = useCallback(async () => {
		setStatus("checking");
		setErrorMsg("");
		try {
			const supabase = createClient();
			const {
				data: { user },
			} = await supabase.auth.getUser();
			if (!user) {
				setErrorMsg("로그인이 필요합니다.");
				setStatus("error");
				return;
			}

			const { data: aal } =
				await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
			if (aal?.currentLevel === "aal2") {
				setStatus("verified");
				return;
			}

			const { data: factors, error: listErr } =
				await supabase.auth.mfa.listFactors();
			if (listErr) {
				setErrorMsg(listErr.message);
				setStatus("error");
				return;
			}

			const verifiedTotp = factors?.totp?.find((f) => f.status === "verified");
			if (verifiedTotp) {
				setFactorId(verifiedTotp.id);
				setStatus("verify");
				return;
			}

			// 미등록 상태면 기존 미완료 팩터 정리 후 새 TOTP 등록(QR) 시작
			const unverifiedTotp = factors?.all?.filter(
				(f) => f.factor_type === "totp" && f.status === "unverified",
			);
			if (unverifiedTotp && unverifiedTotp.length > 0) {
				for (const uf of unverifiedTotp) {
					await supabase.auth.mfa.unenroll({ factorId: uf.id });
				}
			}

			const { data: enrolled, error: enrollErr } =
				await supabase.auth.mfa.enroll({
					factorType: "totp",
					friendlyName: "Microsoft Authenticator",
				});
			if (enrollErr || !enrolled) {
				setErrorMsg(enrollErr?.message || "OTP 등록을 시작할 수 없습니다.");
				setStatus("error");
				return;
			}

			setFactorId(enrolled.id);
			setQrCode(enrolled.totp.qr_code);
			setSecret(enrolled.totp.secret);
			setStatus("enroll");
		} catch (err) {
			setErrorMsg(
				err instanceof Error ? err.message : "인증 상태를 확인하지 못했습니다.",
			);
			setStatus("error");
		}
	}, []);

	useEffect(() => {
		initMfa();
	}, [initMfa]);

	const handleVerify = useCallback(
		async (otpCode: string) => {
			const clean = otpCode.replace(/[^0-9]/g, "");
			if (clean.length !== 6 || !factorId || submitting) return;

			setSubmitting(true);
			setErrorMsg("");
			try {
				const supabase = createClient();
				const { error } = await supabase.auth.mfa.challengeAndVerify({
					factorId,
					code: clean,
				});
				if (error) {
					setErrorMsg("인증번호가 올바르지 않습니다. 다시 확인해 주세요.");
					setCode("");
					return;
				}
				setStatus("verified");
			} catch (err) {
				setErrorMsg(
					err instanceof Error ? err.message : "OTP 확인에 실패했습니다.",
				);
			} finally {
				setSubmitting(false);
			}
		},
		[factorId, submitting],
	);

	const handleReset = useCallback(async () => {
		if (!factorId || submitting) return;
		setSubmitting(true);
		setErrorMsg("");
		try {
			const supabase = createClient();
			const { error } = await supabase.auth.mfa.unenroll({ factorId });
			if (error) {
				setErrorMsg(
					error.message ||
						"기존 인증기 해제에 실패했습니다. 1회 인증 후 다시 시도하거나 Supabase 대시보드에서 삭제해 주세요.",
				);
				return;
			}
			setCode("");
			setFactorId("");
			setQrCode("");
			setSecret("");
			await initMfa();
		} catch (err) {
			setErrorMsg(
				err instanceof Error ? err.message : "인증기 초기화에 실패했습니다.",
			);
		} finally {
			setSubmitting(false);
		}
	}, [factorId, initMfa, submitting]);

	if (status === "verified") {
		return <>{children}</>;
	}

	return (
		<div className="min-h-dvh flex items-center justify-center p-6 bg-[#f8fafc] dark:bg-[#09090b] text-[#0f172a] dark:text-[#f4f4f5] relative">
			<div
				className="fixed inset-0 pointer-events-none opacity-[0.03] dark:invert"
				style={{
					backgroundImage: "radial-gradient(#09090b 1px, transparent 1px)",
					backgroundSize: "20px 20px",
				}}
			/>

			<div className="relative z-10 w-full max-w-sm rounded-2xl border border-[#e2e8f0] dark:border-[#222228] bg-white dark:bg-[#111115] p-6 shadow-sm space-y-5 text-center">
				<div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#2563eb]/10 border border-[#2563eb]/20 text-[#2563eb] dark:text-[#60a5fa]">
					{status === "enroll" ? (
						<KeyRound size={22} />
					) : (
						<ShieldCheck size={22} />
					)}
				</div>

				{status === "checking" && (
					<div className="space-y-1.5 py-2">
						<h1 className="text-base font-bold text-[#0f172a] dark:text-white">
							보안 인증 확인 중
						</h1>
						<p className="text-xs text-[#64748b] dark:text-[#a1a1aa]">
							2단계 인증 상태를 확인하고 있습니다...
						</p>
					</div>
				)}

				{status === "error" && (
					<div className="space-y-3">
						<h1 className="text-base font-bold text-[#0f172a] dark:text-white">
							접근 확인 실패
						</h1>
						<p className="text-xs text-[#ef4444] break-keep">{errorMsg}</p>
						<div className="flex gap-2">
							<Link
								href="/dashboard"
								className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#e2e8f0] dark:border-[#222228] text-xs font-bold text-[#475569] dark:text-[#a1a1aa]"
							>
								<ArrowLeft size={14} />
								대시보드
							</Link>
							<button
								type="button"
								onClick={initMfa}
								className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-[#2563eb] text-xs font-bold text-white hover:bg-[#1d4ed8]"
							>
								다시 시도
							</button>
						</div>
					</div>
				)}

				{(status === "verify" || status === "enroll") && (
					<form
						onSubmit={(e) => {
							e.preventDefault();
							void handleVerify(code);
						}}
						className="space-y-4"
					>
						<div className="space-y-1">
							<h1 className="text-base font-bold text-[#0f172a] dark:text-white">
								{status === "enroll"
									? "Microsoft Authenticator 등록"
									: "2단계 OTP 인증"}
							</h1>
							<p className="text-xs text-[#64748b] dark:text-[#a1a1aa] break-keep">
								{status === "enroll"
									? "앱으로 아래 QR 코드를 스캔한 뒤 6자리 번호를 입력하세요."
									: "Microsoft Authenticator 앱의 6자리 번호를 입력하세요."}
							</p>
						</div>

						{status === "enroll" && qrCode && (
							<div className="space-y-2">
								<div className="mx-auto inline-flex rounded-xl border border-[#e2e8f0] bg-white p-2.5">
									{/* eslint-disable-next-line @next/next/no-img-element */}
									<img
										src={qrCode}
										alt="Microsoft Authenticator 등록 QR 코드"
										className="h-40 w-40"
									/>
								</div>
								{secret && (
									<p className="text-[10px] text-[#64748b] dark:text-[#a1a1aa] break-all select-all tabular-nums">
										수동 입력 키: {secret}
									</p>
								)}
							</div>
						)}

						<div className="space-y-2">
							<input
								type="text"
								inputMode="numeric"
								autoComplete="one-time-code"
								maxLength={6}
								placeholder="000000"
								value={code}
								onChange={(e) => {
									const next = e.target.value
										.replace(/[^0-9]/g, "")
										.slice(0, 6);
									setCode(next);
									setErrorMsg("");
									if (next.length === 6) {
										void handleVerify(next);
									}
								}}
								className="h-12 w-full rounded-xl border border-[#cbd5e1] dark:border-[#27272a] bg-[#f8fafc] dark:bg-[#09090b] text-center tabular-nums text-xl font-extrabold tracking-[0.4em] text-[#0f172a] dark:text-white placeholder:tracking-[0.3em] placeholder:text-[#94a3b8] focus:border-[#2563eb] focus:outline-none"
							/>
							{errorMsg && (
								<p className="text-xs font-semibold text-[#ef4444]">
									{errorMsg}
								</p>
							)}
						</div>

						<div className="flex gap-2">
							<Link
								href="/dashboard"
								className="inline-flex h-10 items-center justify-center rounded-xl border border-[#e2e8f0] dark:border-[#222228] px-3.5 text-xs font-bold text-[#475569] dark:text-[#a1a1aa]"
							>
								취소
							</Link>
							<button
								type="submit"
								disabled={code.length !== 6 || submitting}
								className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-[#2563eb] text-xs font-bold text-white hover:bg-[#1d4ed8] disabled:opacity-50"
							>
								{submitting ? "확인 중..." : "인증하기"}
							</button>
						</div>

						{status === "verify" && (
							<button
								type="button"
								disabled={submitting}
								onClick={() => void handleReset()}
								className="text-[11px] font-medium text-[#64748b] underline underline-offset-2 hover:text-[#0f172a] dark:text-[#a1a1aa] dark:hover:text-white disabled:opacity-50"
							>
								기존 인증기 해제하고 QR 다시 등록
							</button>
						)}
					</form>
				)}
			</div>
		</div>
	);
}
