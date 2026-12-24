"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  useLoginMutation,
  useVerify2FALoginMutation,
  useSetup2FAEnableMutation,
} from "@/features/auth/authApi";
import { Eye, EyeOff, Loader2, Headphones, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { TwoFactorSetupModal } from "@/components/auth/two-factor-setup-modal";
import { TwoFactorVerifyModal } from "@/components/auth/two-factor-verify-modal";
import { LoginCustomerCareModal } from "@/components/modals/login-customer-care-modal";
import { getDeviceMetadata } from "@/utils/device-identity";
import { getRoleHomePath } from "@/lib/role-home";
import { useAppSelector } from "@/store/hooks";

type LoginStep = "credentials" | "setup_2fa" | "verify_2fa";

function resolveRoleFromLoginPayload(payload: any): string | undefined {
  return (
    payload?.data?.user?.role ||
    payload?.data?.role ||
    payload?.user?.role ||
    undefined
  );
}

export default function LoginPage() {
  const [step, setStep] = useState<LoginStep>("credentials");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [customerCareOpen, setCustomerCareOpen] = useState(false);

  // 2FA session states
  const [tempToken, setTempToken] = useState("");
  const [qrCode, setQrCode] = useState("");
  const [secret, setSecret] = useState("");

  // Mutations
  const [login, { isLoading: isLoggingIn }] = useLoginMutation();
  const [verify2FALogin, { isLoading: isVerifying2FA }] = useVerify2FALoginMutation();
  const [setup2FAEnable, { isLoading: isEnabling2FA }] = useSetup2FAEnableMutation();

  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  const dark = mounted && resolvedTheme === "dark";
  const reduxRole = useAppSelector((state) => state.auth.user?.role);

  const goHome = (payload?: any) => {
    const role = resolveRoleFromLoginPayload(payload) || reduxRole;
    router.push(getRoleHomePath(role));
  };

  // 1. Initial Username + Password Submission
  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      toast.error("Please fill in all compulsory fields");
      return;
    }
    const deviceMeta = getDeviceMetadata();
    try {
      const result = await login({
        username: username.trim(),
        password: password.trim(),
        deviceId: deviceMeta.deviceId,
        deviceName: deviceMeta.deviceName,
      }).unwrap();

      if (result.success) {
        // Case A: 2FA is already enabled on this account -> verify 6 digits
        if (result.data?.requires2FA) {
          setTempToken(result.data.tempToken);
          setStep("verify_2fa");
          return;
        }

        // Case B: 2FA setup required (forced or first-time)
        if (result.data?.requires2FASetup) {
          setTempToken(result.data.tempToken);
          setQrCode(result.data.qrCode);
          setSecret(result.data.secret);
          setStep("setup_2fa");
          return;
        }

        // Case C: Direct token return
        toast.success("Welcome back!");
        goHome(result);
      } else {
        toast.error(result.message || "Login failed");
      }
    } catch (err: any) {
      toast.error(err?.data?.message || "Invalid username or password");
    }
  };

  // 2. Verifying existing 2FA code during login
  const handleVerify2FALogin = async (code: string) => {
    const deviceMeta = getDeviceMetadata();
    try {
      const result = await verify2FALogin({
        tempToken,
        code,
        deviceId: deviceMeta.deviceId,
        deviceName: deviceMeta.deviceName,
      }).unwrap();

      if (result.success) {
        toast.success("Welcome back!");
        goHome(result);
      } else {
        toast.error(result.message || "Verification failed");
      }
    } catch (err: any) {
      toast.error(err?.data?.message || "Invalid authenticator code");
    }
  };

  // 3. Verifying and Enabling 2FA on initial setup
  const handleEnable2FASetup = async (code: string) => {
    const deviceMeta = getDeviceMetadata();
    try {
      const result = await setup2FAEnable({
        tempToken,
        code,
        deviceId: deviceMeta.deviceId,
        deviceName: deviceMeta.deviceName,
      }).unwrap();

      if (result.success) {
        toast.success("Two-Factor Authentication enabled! Welcome!");
        goHome(result);
      } else {
        toast.error(result.message || "Setup verification failed");
      }
    } catch (err: any) {
      toast.error(err?.data?.message || "Invalid code. Please try again");
    }
  };

  const handleBackToLogin = () => {
    setStep("credentials");
    setPassword("");
    setTempToken("");
  };

  return (
    <div className="relative grid min-h-dvh place-items-center bg-[radial-gradient(circle_at_78%_22%,#d5eaff,transparent_48%)] bg-[#f2f5fa] p-2.5 text-foreground dark:bg-[radial-gradient(circle_at_78%_22%,#1b3558,transparent_48%)] dark:bg-[#17191c] max-[750px]:py-[68px] min-[751px]:p-8">
      <button
        type="button"
        onClick={() => setTheme(dark ? "light" : "dark")}
        aria-label={dark ? "Use light theme" : "Use dark theme"}
        className="absolute right-4 top-4 z-10 grid h-[42px] w-[42px] place-items-center rounded-[9px] border border-border bg-card text-muted-foreground hover:text-foreground"
      >
        {dark ? <Sun size={19} /> : <Moon size={19} />}
      </button>

      <div className="flex w-full max-w-[430px] items-center min-[751px]:w-[min(925px,94vw)] min-[751px]:max-w-none">
        <section className="relative z-[1] w-full rounded-[22px] border border-transparent bg-card px-5 py-7 shadow-[0_19px_58px_#09254924] dark:border-border min-[751px]:w-[49%] min-[751px]:px-[46px] min-[751px]:py-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-light.webp" alt="StudioPass" width={129} height={60} className="mx-auto mb-[31px] mt-[5px] h-[60px] w-auto dark:hidden" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-dark.webp" alt="" width={129} height={60} className="mx-auto mb-[31px] mt-[5px] hidden h-[60px] w-auto dark:block" />

          {step === "credentials" && (
            <form onSubmit={handleSubmitCredentials} className="grid gap-[18px]">
              <label className="grid gap-2 text-sm font-medium">
                <span>Username <Required /></span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                  disabled={isLoggingIn}
                  autoFocus
                  className={INPUT}
                />
              </label>

              <div className="grid gap-2 text-sm font-medium">
                <label htmlFor="login-password">Password <Required /></label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                    disabled={isLoggingIn}
                    className={`${INPUT} pr-12 [&::-ms-reveal]:hidden`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1 top-[3px] grid h-10 w-[46px] place-items-center rounded-lg text-muted-foreground hover:bg-tint hover:text-foreground"
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {/* No self-service reset for staff yet: an administrator sets a new password from the user's page */}
              <p className="text-right text-[13px] text-muted-foreground">Forgot password? Contact your administrator.</p>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#173d68] text-sm font-semibold text-white hover:bg-[#375586] disabled:opacity-45 dark:bg-primary dark:hover:bg-primary-hover"
              >
                {isLoggingIn && <Loader2 size={16} className="animate-spin" />}
                {isLoggingIn ? "Signing in..." : "Sign in"}
              </button>

              <button
                type="button"
                onClick={() => setCustomerCareOpen(true)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg text-sm text-link hover:bg-tint"
              >
                <Headphones size={17} />
                Contact Customer Care
              </button>
            </form>
          )}

          {step === "setup_2fa" && (
            <TwoFactorSetupModal qrCode={qrCode} secret={secret} isLoading={isEnabling2FA} onVerify={handleEnable2FASetup} />
          )}

          {step === "verify_2fa" && (
            <TwoFactorVerifyModal isLoading={isVerifying2FA} onVerify={handleVerify2FALogin} onBackToLogin={handleBackToLogin} />
          )}

          <small className="mt-4 block text-center text-xs text-muted-foreground">© 2026 StudioPass by Next Go Tech</small>
        </section>

        <div className="-ml-[7%] flex h-[650px] w-[58%] items-end justify-end rounded-[26px] bg-[linear-gradient(154deg,#0064df99,#06337b52_49%,#001e51fa_91%),url('/login-console.webp')] bg-cover bg-[center_20%] p-[46px] text-right text-4xl font-semibold text-white shadow-[0_18px_62px_#08468133] max-[750px]:hidden">
          <div>
            StudioPass
            <span className="mt-1.5 block text-[15px] font-normal tracking-[1.1px]">Radio, TV and channel workspace</span>
          </div>
        </div>
      </div>

      <LoginCustomerCareModal open={customerCareOpen} onClose={() => setCustomerCareOpen(false)} />
    </div>
  );
}

const INPUT =
  "h-[46px] w-full rounded-[9px] border border-[#ccd6df] bg-card px-[11px] text-sm font-normal text-foreground outline-none focus:border-ring disabled:opacity-60 dark:border-border max-[850px]:text-base";

function Required() {
  return <span className="font-bold text-[#bf233c] dark:text-[#ff94a8]" aria-hidden="true">*</span>;
}
