/** Esqueleto instantâneo mostrado enquanto a página do servidor carrega. */
export function PageSkeleton() {
  return (
    <div className="relative min-h-screen overflow-hidden" aria-busy="true">
      <div className="relative z-10 h-[88px] lg:h-[112px] bg-gradient-to-b from-[rgba(4,4,6,.92)] to-transparent" />
      <div className="relative z-10 max-w-[1520px] mx-auto px-4 lg:px-8 grid lg:grid-cols-[300px_1fr_316px] gap-7">
        <div className="h-[560px] rounded-[22px] bg-white/[0.04] animate-pulse" />
        <div className="space-y-3">
          <div className="h-[120px] rounded-2xl bg-white/[0.04] animate-pulse" />
          <div className="h-[96px] rounded-[14px] bg-white/[0.04] animate-pulse" />
          <div className="h-[82px] rounded-[14px] bg-white/[0.03] animate-pulse" />
          <div className="h-[82px] rounded-[14px] bg-white/[0.03] animate-pulse" />
        </div>
        <div className="h-[340px] rounded-[18px] bg-white/[0.04] animate-pulse" />
      </div>
    </div>
  );
}
