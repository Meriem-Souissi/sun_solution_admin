import Image from "next/image";
import Button from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 px-4 text-center">
      <Image src="/images/logo.png" alt="Sun Solution" width={90} height={90} />
      <p className="section-title">Erreur 404</p>
      <h1 className="text-3xl font-bold text-(--ink)">Page introuvable</h1>
      <p className="max-w-sm text-sm text-(--slate)">
        La page demandée n&apos;existe pas ou a été déplacée.
      </p>
      <Button href="/" variant="sun" icon="chevron-left">
        Retour au tableau de bord
      </Button>
    </div>
  );
}
