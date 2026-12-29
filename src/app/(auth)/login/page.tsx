import { cookies, headers } from "next/headers";
import { detectInstallTarget, INSTALL_COOKIE } from "@/lib/install";
import { InstallScreen } from "./install-screen";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const [requestHeaders, cookieStore] = await Promise.all([headers(), cookies()]);
  const target = cookieStore.has(INSTALL_COOKIE)
    ? null
    : detectInstallTarget(requestHeaders.get("user-agent") ?? "");

  return (
    <>
      <LoginForm />
      {target && <InstallScreen target={target} />}
    </>
  );
}
