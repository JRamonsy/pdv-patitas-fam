import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Heart, MapPin, Package, PawPrint, Phone, Sparkles } from "lucide-react";
import { publicSocialLinks, publicStores } from "@/lib/public-store-info";
import PublicAccessLink from "@/components/PublicAccessLink";

export const metadata = {
  title: "Patitas FAM | Para quienes hacen familia",
  description: "Alimento, accesorios y productos para el cuidado de tus mascotas en Patitas FAM.",
};

const categories = [
  { icon: Package, title: "Alimento", description: "Opciones a granel y en bulto para acompañar su día a día." },
  { icon: Heart, title: "Cuidado y salud", description: "Productos para cuidar de quienes siempre están contigo." },
  { icon: Sparkles, title: "Accesorios y hábitat", description: "Detalles para hacer su espacio y sus días más cómodos." },
];

export default function HomePage() {
  return (
    <div className="landing-page min-h-screen overflow-hidden text-[#1c1c1e]">
      <header className="fixed inset-x-0 top-0 z-40 border-b border-[#d8d8dd]/70 bg-white/85 backdrop-blur-xl">
        <nav aria-label="Navegación principal" className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-3 px-5 sm:px-8">
          <Link href="/" aria-label="Patitas FAM, inicio" className="flex items-center gap-3">
            <Image src="/huella-logo-patitas-fam.png" alt="" width={44} height={44} priority className="size-11 rounded-2xl bg-black object-contain p-1" />
            <span className="text-lg font-black tracking-tight">Patitas FAM<span className="block text-[9px] font-bold uppercase tracking-[0.21em] text-[#636366]">Para quienes hacen familia</span></span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-7">
            <a href="#sucursales" className="hidden text-sm font-semibold text-[#636366] transition hover:text-[#1c1c1e] sm:inline">Sucursales</a>
            <Link href="/catalogo" className="hidden text-sm font-semibold text-[#636366] transition hover:text-[#1c1c1e] sm:inline">Ver productos</Link>
            <PublicAccessLink />
          </div>
        </nav>
      </header>

      <main className="pt-20">
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20 lg:min-h-[650px] lg:grid-cols-[1.1fr_.9fr] lg:gap-16 lg:py-24">
          <div className="landing-enter">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#d8d8dd] bg-white/80 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#636366]"><PawPrint size={14} aria-hidden="true" /> Cerca de ti, cerca de ellos</p>
            <h1 className="max-w-2xl text-[clamp(3rem,8vw,6.5rem)] font-black leading-[0.98] tracking-[-0.065em]">Ellos son familia.<span className="block text-[#8e8e93]">Los cuidamos contigo.</span></h1>
            <p className="mt-7 max-w-lg text-base leading-relaxed text-[#636366] sm:text-lg">Alimento, cuidado y todo lo que necesitan para acompañarte en cada momento.</p>
            <a href="#sucursales" className="mt-9 inline-flex min-h-14 items-center gap-3 rounded-full bg-[#1c1c1e] px-6 text-sm font-bold text-white shadow-[0_12px_30px_rgb(28_28_30/15%)] transition hover:-translate-y-0.5 hover:bg-[#3a3a3c]">Conoce nuestras sucursales <ArrowDown size={17} aria-hidden="true" /></a>
            <Link href="/catalogo" className="mt-3 ml-0 inline-flex min-h-14 items-center gap-2 rounded-full border border-[#d8d8dd] bg-white px-6 text-sm font-bold transition hover:bg-[#f2f2f7] sm:ml-3">Ver productos <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          <div className="landing-enter landing-enter-late relative mx-auto w-full max-w-[520px]" aria-hidden="true">
            <div className="landing-orbit absolute inset-[8%] rounded-full border border-[#d8d8dd]" />
            <div className="relative grid aspect-square place-items-center overflow-hidden rounded-[44px] border border-white bg-gradient-to-br from-white via-[#f6f6f8] to-[#e5e5ea] shadow-[0_25px_80px_rgb(28_28_30/10%)] sm:rounded-[64px]">
              <div className="absolute left-8 top-8 flex items-center gap-2 rounded-full border border-white bg-white/75 px-4 py-2 text-xs font-bold text-[#636366] shadow-sm backdrop-blur"><span className="size-2 rounded-full bg-[#356859]" /> Hecho para compartir</div>
              <div className="landing-float grid size-[52%] place-items-center rounded-[34%] bg-[#1c1c1e] p-[8%] shadow-[0_24px_50px_rgb(28_28_30/22%)]"><Image src="/huella-logo-patitas-fam.png" alt="" width={280} height={280} priority className="h-full w-full object-contain" /></div>
              <div className="absolute bottom-8 right-8 rounded-2xl border border-white bg-white/80 px-5 py-3 shadow-sm backdrop-blur"><p className="text-[10px] font-bold uppercase tracking-[0.17em] text-[#636366]">Siempre juntos</p><p className="mt-1 text-sm font-black">Patitas FAM <span className="text-[#356859]">♥</span></p></div>
            </div>
          </div>
        </section>

        <section id="productos" className="scroll-mt-24 border-y border-[#d8d8dd]/70 bg-white/65 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#636366]">Para cada etapa</p><h2 className="mt-4 text-4xl font-black tracking-[-0.05em] sm:text-5xl">Todo para su bienestar.</h2><p className="mt-4 text-base leading-relaxed text-[#636366]">Pequeños cuidados que hacen más grandes los momentos juntos.</p></div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">{categories.map(({ icon: Icon, title, description }, index) => <article key={title} className="group rounded-[28px] border border-[#e5e5ea] bg-white p-6 shadow-[0_10px_35px_rgb(28_28_30/4%)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_45px_rgb(28_28_30/9%)] sm:p-8"><div className="flex items-start justify-between"><span className="grid size-12 place-items-center rounded-2xl bg-[#f2f2f7] text-[#1c1c1e]"><Icon size={21} aria-hidden="true" /></span><span className="text-xs font-bold text-[#8e8e93]">0{index + 1}</span></div><h3 className="mt-8 text-xl font-black tracking-tight">{title}</h3><p className="mt-3 text-sm leading-relaxed text-[#636366]">{description}</p></article>)}</div>
          </div>
        </section>

        <section id="sucursales" className="scroll-mt-24 mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#636366]">Estamos cerca</p><h2 className="mt-4 text-4xl font-black tracking-[-0.05em] sm:text-5xl">Dos sucursales,<br />una misma familia.</h2></div><p className="max-w-xs text-sm leading-relaxed text-[#636366]">Encuentra tu Patitas FAM y acompáñanos a cuidar de ellos.</p></div>
          <div className="mt-10 grid gap-4 md:grid-cols-2">{publicStores.map((store, index) => <article key={store.name} className="flex min-h-64 flex-col rounded-[30px] border border-[#d8d8dd] bg-white/80 p-7 shadow-[0_12px_40px_rgb(28_28_30/5%)] sm:p-9"><div className="flex items-start justify-between"><span className="grid size-12 place-items-center rounded-2xl bg-[#f2f2f7]"><MapPin size={21} aria-hidden="true" /></span><span className="text-xs font-bold uppercase tracking-[0.16em] text-[#8e8e93]">Sucursal 0{index + 1}</span></div><h3 className="mt-8 text-2xl font-black tracking-tight">{store.name}</h3>{store.address && <p className="mt-3 text-sm leading-relaxed text-[#636366]">{store.address}</p>}{store.hours && <p className="mt-2 text-sm text-[#636366]">{store.hours}</p>}{store.phone && <p className="mt-2 text-sm text-[#636366]">{store.phone}</p>}{(store.mapsUrl || store.phoneUrl) ? <div className="mt-auto flex flex-wrap gap-x-6 gap-y-3 pt-6">{store.mapsUrl && <a href={store.mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold hover:underline">Cómo llegar <ArrowUpRight size={16} aria-hidden="true" /></a>}{store.phoneUrl && <a href={store.phoneUrl} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold hover:underline"><Phone size={16} aria-hidden="true" /> Contactar</a>}</div> : <p className="mt-auto pt-6 text-sm text-[#636366]">Información de ubicación y contacto próximamente.</p>}</article>)}</div>
        </section>
      </main>
      <footer className="border-t border-[#d8d8dd] bg-white/70"><div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8"><div><p className="font-black tracking-tight">Patitas FAM</p><p className="mt-1 text-sm text-[#636366]">Para quienes hacen familia.</p></div><div className="flex flex-wrap items-center gap-5">{publicSocialLinks.map((social) => <a key={social.url} href={social.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-[#636366] hover:text-[#1c1c1e]">{social.label}</a>)}<a href="#sucursales" className="inline-flex items-center gap-1 text-sm font-semibold text-[#636366] hover:text-[#1c1c1e]">Nuestras sucursales <ArrowRight size={15} aria-hidden="true" /></a></div></div></footer>
    </div>
  );
}
