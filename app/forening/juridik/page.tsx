import type { Metadata } from "next";
import { ContentSection } from "@/components/ContentSection";
import { ModulePage } from "@/components/ModulePage";
import { JuridikModul } from "@/components/juridik/JuridikModul";
import { foreningModulMetadata } from "@/lib/forening-metadata-server";

export async function generateMetadata(): Promise<Metadata> {
  return {
    ...(await foreningModulMetadata("Juridik")),
    description:
      "Vägledande domar per ämne — underlag inför styrelsebeslut.",
  };
}

export default function ForeningJuridikPage() {
  return (
    <ModulePage
      title="Juridik"
      icon="⚖️"
      intro="Vägledande domar från det gemensamma biblioteket, samlade per ämne. Materialet ersätter inte juridisk rådgivning."
    >
      <ContentSection title="Bibliotek" plain>
        <JuridikModul />
      </ContentSection>
    </ModulePage>
  );
}
