'use client';
import Link from 'next/link';
export default function EloError({reset}:{reset:()=>void}) {
  return <main className="mx-auto max-w-xl p-8 pt-24 text-center text-white"><h1 className="text-2xl">Não foi possível carregar seu elo.</h1><p className="my-5 text-sm text-zinc-400">Seu progresso continua salvo. Tente carregar novamente.</p><button onClick={reset} className="rounded-xl bg-red-900 px-5 py-3">Tentar novamente</button><Link href="/dashboard" className="block mt-6 text-sm">Voltar ao início</Link></main>;
}
