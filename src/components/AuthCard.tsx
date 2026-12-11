import { APP_NAME, TEAM_LABEL } from "@/lib/env";

export function AuthCard({ children, title, subtitle }: { children: React.ReactNode; title?: string; subtitle?: string }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center px-5 py-10">
      <div className="w-full max-w-[400px] animate-pop">
        <div className="mb-7 flex flex-col items-center text-center">
          <img src="/icon-192.png" alt="" className="mb-4 h-[76px] w-[76px] rounded-[20px] shadow-float" />
          <h1 className="text-[28px] font-bold tracking-tight">{title ?? APP_NAME}</h1>
          <p className="mt-1 text-[15px] text-muted">{subtitle ?? TEAM_LABEL}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
