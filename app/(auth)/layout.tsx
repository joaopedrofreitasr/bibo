import { Logo } from "@/components/brand/logo";
import { brand } from "@/lib/config/brand";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-gradient-to-b from-accent/60 to-background px-4 py-10">
      <header className="flex flex-col items-center gap-2 text-center">
        <Logo />
        <p className="text-sm text-muted-foreground">{brand.tagline}</p>
      </header>
      <main id="conteudo" className="w-full max-w-md">
        {children}
      </main>
    </div>
  );
}
