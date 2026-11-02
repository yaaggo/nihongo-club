/**
 * Fundo único do site (Monte Fuji, lua e atmosfera). Vive no layout raiz, então não
 * remonta nem redimensiona ao navegar: é sempre a mesma imagem, no mesmo enquadramento.
 */
export function AppBackground() {
  return (
    <div aria-hidden className="fixed inset-0 -z-10 pointer-events-none bg-[#07070a]">
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/japanese-night-bg.webp')" }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(5,5,7,.88) 0%, rgba(5,5,7,.55) 30%, rgba(5,5,7,.1) 60%, rgba(5,5,7,.05) 100%), linear-gradient(180deg, rgba(5,5,7,.5) 0%, rgba(5,5,7,0) 25%, rgba(5,5,7,.25) 100%)',
        }}
      />
      <div
        className="absolute right-[5%] sm:right-[12%] top-[-30px] w-[520px] h-[460px] animate-moon"
        style={{ background: 'radial-gradient(circle at 50% 45%, rgba(190,40,45,.22), transparent 65%)' }}
      />
    </div>
  );
}
