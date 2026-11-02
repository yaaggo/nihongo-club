/** Esqueleto instantâneo mostrado enquanto a página do servidor carrega. */
export function PageSkeleton() {
  return (
    <div className="relative min-h-screen bg-[#07070a] overflow-hidden" aria-busy="true">
      <div
        className="fixed inset-0 z-0 bg-no-repeat pointer-events-none opacity-60"
        style={{ backgroundImage: "url('/images/japanese-night-bg.webp')", backgroundSize: '125% auto', backgroundPosition: '75% 97%' }}
      />
      <div className="fixed inset-0 z-0 bg-gradient-to-r from-[rgba(5,5,7,.92)] via-[rgba(5,5,7,.4)] to-[rgba(5,5,7,.15)]" />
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
