import { EjIBruk } from "@/components/EjIBruk";
import Link from "next/link";
import { FilmDemo } from "@/components/FilmDemo";
import { ModuleCard } from "@/components/ModuleCard";
import { ForeningHeroEtikett } from "@/components/forening/ForeningHeroEtikett";
import { ForeningHubbRubrik } from "@/components/forening/ForeningHubbRubrik";
import { ForeningSnabbvagar } from "@/components/forening/ForeningSnabbvagar";
import { ForeningValkommenRand } from "@/components/forening/ForeningValkommenRand";
import { SkapaEllerTestinloggning } from "@/components/forening/SkapaEllerTestinloggning";
import { TestforeningStartKnappar } from "@/components/forening/TestforeningStartKnappar";
import { ForeningPrisPanel } from "@/components/pris/ForeningPrisPanel";
import { PublikPrisInfo } from "@/components/pris/PublikPrisInfo";
import { HuvudsidaPersonal } from "@/components/plattform/HuvudsidaPersonal";
import { TekniskForvaltningErbjudande } from "@/components/pris/TekniskForvaltningErbjudande";
import { UnderhallsplanReklam } from "@/components/pris/UnderhallsplanReklam";
import { FORENING_MODULER, hubbModuler } from "@/lib/forening-moduler";
import { ARSAVTAL_RABATT_PROCENT } from "@/lib/prislista";
import { MejlaLankStartRuta } from "@/components/styrelsemassa/MejlaLankStartRuta";
import { InbjudanHuvudsidaInnehall } from "@/components/inbjudan/InbjudanHuvudsidaInnehall";
import { HUVUDSIDA_MASSA_QUERY } from "@/lib/massa-lank";

type BrfForetagHomeProps = {
  mode: "public" | "forening";
};

const featuredPublic = [
  {
    title: "Årshjul",
    description:
      "Årshjulet ger en tydlig översikt över året. Planeringen av styrelsearbetet blir mer överskådlig — med påminnelser, återkommande uppgifter och långsiktiga datum samlade på ett ställe.",
    anchor: "#moduler",
    bullets: [
      "Se vad som ska göras — och när",
      "Påminnelser i appen för stämma, OVK och återkommande uppgifter (mejlutskick ej i bruk)",
      "Mindre risk att något glöms bort mellan mandatperioder",
    ],
  },
  {
    title: "Medlemmar & lägenhetsarkiv",
    description:
      "Här sparas aktuell information och historik för respektive lägenhet. Handlingar från äldre projekt samlas på ett ställe — så styrelsen slipper leta i mejl och mappar när något behöver följas upp.",
    anchor: "#moduler",
    bullets: [
      "Aktuell status och historik per lägenhet",
      "Gamla projekt och handlingar på samma ställe",
      "Enklare uppföljning vid överlåtelse och renovering",
    ],
  },
  {
    title: "Underhållsplan",
    description:
      "Ett levande dokument som uppdateras när fastighetens behov förändras — i linje med Boverkets krav på teknisk underhållsplan i ekonomiska planer (50 år, komponenter, åtgärder, tid och kostnad). Planen knyter ihop utfört arbete med kommande underhåll och avsättning. Renoveringar kan tas med ända tillbaka till byggnadsåret när fakturor eller annat underlag finns; besiktningar bygger på det senast utförda och planeras framåt. Historiken ger fotfäste när framtida åtgärder och belopp ska läggas in.",
    anchor: "#moduler",
    bullets: [
      "Renoveringar sedan byggnadsåret när fakturor eller underlag finns — besiktningar från senaste tillfället",
      "Underlag till årsbudgeten: avsättning per kvm, besiktningar och kostnadsfört underhåll",
      "Större renoveringar med intervall och livscykel — avsättning per kvm och år",
    ],
  },
  {
    title: "Upphandling",
    description:
      "Strukturerad upphandling utan mejlkaos. Vi publicerar underlag, bjuder in entreprenörer och tar emot anbud — säkert och spårbart, utan att anbud syns på föreningssidan.",
    anchor: "#upphandlingar",
    bullets: [
      "Från mindre servicejobb till större entreprenader",
      "Inbjudan till underlag via oss",
      "Anbud hanteras konfidentiellt av Styrelse-Navet",
    ],
  },
] as const;

const erfarenhetOmraden = [
  {
    titel: "Teknisk förvaltning",
    text: "Drift, underhåll och tekniska beslut som håller över tid.",
  },
  {
    titel: "Upphandling",
    text: "Förfrågningsunderlag, anbud och avtal utan onödiga risker.",
  },
  {
    titel: "Projektledning",
    text: "Från planering till genomförande — tydlig styrning i varje steg.",
  },
  {
    titel: "Skadeutredning",
    text: "Analys, dokumentation och rätt åtgärder när skadan är framme.",
  },
] as const;

export function BrfForetagHome({ mode }: BrfForetagHomeProps) {
  const base = mode === "forening" ? "/forening" : "";
  const isForening = mode === "forening";

  const modules = (isForening ? hubbModuler() : FORENING_MODULER).map((mod) => ({
    title: mod.title,
    description: mod.description,
    href: isForening ? `${base}${mod.path}` : mod.path,
  }));

  return (
    <main>
      {!isForening ? <InbjudanHuvudsidaInnehall /> : null}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          {isForening && <ForeningHeroEtikett />}
          <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-[1.15] text-foreground sm:text-[2.75rem]">
            {isForening ? (
              <ForeningHubbRubrik />
            ) : (
              "Förenkla styrelsearbetet — från årshjul till lägenhetsarkiv"
            )}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            {isForening
              ? "Upphandling, underhållsplan, guider och dokumentation samlat för er förening. Enkelt, strukturerat och spårbart."
              : "Styrelse-Navet ger er översikt, struktur och spårbarhet. Mindre tid i mejl och mappar — mer tid på beslut som håller för föreningen."}
          </p>

          {isForening && <ForeningValkommenRand />}

          {!isForening && (
            <ul className="mt-6 space-y-1 text-sm text-foreground">
              <li>30 dagar gratis — ingen bindning</li>
              <li>Årshjul, underhåll, upphandling och lägenhetsarkiv</li>
              <li>Framtaget ur verkliga behov i Brf-styrelser</li>
            </ul>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            {isForening ? (
              <>
                <Link
                  href={`${base}/arshjul`}
                  className="brf-knapp-gron px-5 py-3 text-base"
                >
                  Årshjul
                </Link>
                <Link
                  href="#moduler"
                  className="brf-knapp-gron-kontur px-5 py-3 text-base"
                >
                  Alla moduler
                </Link>
                <Link
                  href="#intro-film"
                  className="brf-lank-gron px-2 py-3 text-sm underline underline-offset-4"
                >
                  Se kort film (30 sek)
                </Link>
              </>
            ) : (
              <>
                <TestforeningStartKnappar variant="hero" />
                <Link
                  href="/upphandling"
                  className="brf-knapp-gron-kontur px-5 py-3 text-base"
                >
                  Aktuella upphandlingar
                </Link>
                <Link
                  href="#teknisk-forvaltning"
                  className="brf-lank-gron px-2 py-3 text-sm underline underline-offset-4"
                >
                  Teknisk förvaltning
                </Link>
                <Link
                  href="/medlem"
                  className="brf-lank-gron px-2 py-3 text-sm underline underline-offset-4"
                >
                  Felanmälan (medlem)
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {!isForening && (
        <section
          id="plattformen"
          className="scroll-mt-24 border-b border-border bg-surface/60"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
            <div className="max-w-3xl">
              <h2 className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl">
                Hjälpmedel som följer styrelsearbetet — och fastigheten
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
                På plattformen finns alla hjälpmedel som behövs för att förenkla
                styrelsearbetet. Modulerna är framtagna utifrån kända behov hos
                styrelser i bostadsrättsföreningar — inte som generiska
                IT-funktioner.
              </p>
              <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
                Styrelsearbetet har förändrats de senaste åren, och fastighetens
                behov förändras över tid. Styrelse-Navet ger stöd, hjälpmedel,
                spårbarhet och råd — så ni har struktur när förutsättningarna
                skiftar.
              </p>
            </div>
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  titel: "Stöd",
                  text: "Vägledning i vardagen — från årshjul till beslut inför stämma.",
                },
                {
                  titel: "Hjälpmedel",
                  text: "Årshjul, lägenhetsarkiv, underhåll och upphandling — i samma miljö.",
                },
                {
                  titel: "Spårbarhet",
                  text: "Historik per lägenhet och projekt — underlag som följer med över tid.",
                },
                {
                  titel: "Råd",
                  text: "Guider och tips grundade i hur styrelser faktiskt arbetar.",
                },
              ].map((punkt) => (
                <li
                  key={punkt.titel}
                  className="border-l-2 border-primary/50 pl-4"
                >
                  <h3 className="font-semibold text-foreground">{punkt.titel}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {punkt.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {!isForening && (
        <section
          id="erfarenhet"
          className="scroll-mt-24 border-b border-border bg-panel/70"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
            <div className="max-w-2xl">
              <h2 className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl">
                Över 25 års erfarenhet — inbyggd i varje modul
              </h2>
              <p className="mt-3 text-muted leading-relaxed">
                Styrelse-Navet är inte en generisk IT-lösning. Funktionen och
                upplägget är framtaget av personer som arbetat nära styrelser,
                förvaltare och entreprenörer i mer än ett kvartsekel.
              </p>
            </div>
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {erfarenhetOmraden.map((omrade) => (
                <li
                  key={omrade.titel}
                  className="border-l-2 border-primary/50 pl-4"
                >
                  <h3 className="font-semibold text-foreground">{omrade.titel}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {omrade.text}
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-sm text-muted">
              Se hur ni kan anlita oss för{" "}
              <Link
                href="#teknisk-forvaltning"
                className="font-medium text-primary hover:text-primary-dark"
              >
                teknisk förvaltning och övriga tjänster
              </Link>
              .
            </p>
          </div>
        </section>
      )}

      {!isForening && <TekniskForvaltningErbjudande />}

      {!isForening && (
        <section className="border-b border-border bg-surface">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-4 py-4 text-center text-sm sm:px-6">
            <p>
              <span className="font-semibold text-primary-dark">
                30 dagar gratis
              </span>
              <span className="text-muted"> — testa hela plattformen</span>
            </p>
            <p>
              <span className="font-semibold text-primary-dark">
                −{ARSAVTAL_RABATT_PROCENT}&nbsp;%
              </span>
              <span className="text-muted">
                {" "}
                på ettårsavtal vs månadsdebitering
              </span>
            </p>
          </div>
        </section>
      )}

      {isForening && <ForeningSnabbvagar />}

      {!isForening && (
        <section id="fokus" className="border-b border-border bg-surface/40">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="mb-10 max-w-2xl">
              <h2 className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl">
                Fyra verktyg som gör skillnad i vardagen
              </h2>
              <p className="mt-2 text-muted">
                Översikt med årshjulet, historik i lägenhetsarkivet, långsiktig
                underhållsplan och trygg upphandling — i samma portal.
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              {featuredPublic.map((mod) => (
                <div
                  key={mod.title}
                  className="flex flex-col border-t border-border pt-6"
                >
                  <h3 className="text-xl font-semibold text-foreground">
                    {mod.title}
                  </h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">
                    {mod.description}
                  </p>
                  <ul className="mt-4 space-y-1.5">
                    {mod.bullets.map((punkt) => (
                      <li
                        key={punkt}
                        className="flex gap-2 text-sm text-foreground/90"
                      >
                        <span className="text-primary" aria-hidden>
                          •
                        </span>
                        {punkt}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={mod.anchor}
                    className="mt-5 text-sm font-medium text-primary hover:text-primary-dark"
                  >
                    {mod.title === "Upphandling"
                      ? "Läs mer om upphandling"
                      : "Se modulerna"}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section
        id="moduler"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
      >
        <div className="mb-10 max-w-2xl">
          <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">
            {isForening ? "Moduler" : "Tolv moduler — ett nav för styrelsen"}
          </h2>
          <p className="mt-2 text-muted">
            {isForening
              ? "Öppna en modul och arbeta. Snabbvägarna ovan är de fyra ni valt."
              : "Från årshjul och lägenhetsarkiv till underhåll, upphandling och juridik. Klicka på en modul för att läsa om funktionerna — skapa er förening när ni är redo."}
          </p>
        </div>
        <div className="grid gap-x-12 border-t border-border lg:grid-cols-2">
          {modules.map((mod) => (
            <ModuleCard key={mod.title} {...mod} />
          ))}
        </div>
      </section>

      {!isForening && <UnderhallsplanReklam lage="public" />}

      {!isForening ? (
        <section
          id="upphandlingar"
          className="border-y border-border bg-surface/60"
        >
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="mb-10 max-w-2xl">
              <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">
                Upphandling via Styrelse-Navet
              </h2>
              <p className="mt-2 text-muted">
                En egen yta för aktuella projekt — skiljd från övriga
                styrelsemoduler. Entreprenörer ser projektinformation och kan
                anmäla intresse. Underlag och anbud hanteras av oss,
                konfidentiellt.
              </p>
            </div>

            <ol className="mb-10 grid gap-4 sm:grid-cols-3">
              {[
                {
                  steg: "1",
                  titel: "Projektet syns publikt",
                  text: "Kort information om vad som upphandlas — utan kontaktuppgifter eller underlag.",
                },
                {
                  steg: "2",
                  titel: "Intresse och inbjudan",
                  text: "Entreprenörer anmäler intresse. Vi bjuder in utvalda till förfrågningsunderlaget.",
                },
                {
                  steg: "3",
                  titel: "Anbud till oss",
                  text: "Anbud kommer till Styrelse-Navet. Anbudsgivare ser inte varandra — föreningen ser inte råa anbud.",
                },
              ].map((item) => (
                <li
                  key={item.steg}
                  className="rounded-2xl border border-border bg-background p-5"
                >
                  <p className="text-sm text-muted">
                    Steg {item.steg}
                  </p>
                  <h3 className="mt-2 font-semibold text-foreground">
                    {item.titel}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">
                    {item.text}
                  </p>
                </li>
              ))}
            </ol>

            <div className="rounded-2xl border border-primary/25 bg-panel/80 px-6 py-8 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-10 sm:py-10">
              <div className="max-w-xl">
                <h3 className="text-xl font-semibold text-foreground sm:text-2xl">
                  Se aktuella projekt
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
                  Öppna upphandlingssidan — enbart projektöversikt, sök och
                  intresseanmälan. Utan övriga styrelsemoduler.
                </p>
              </div>
              <Link
                href="/upphandling"
                className="brf-knapp-gron mt-6 w-full px-8 py-4 text-base sm:mt-0 sm:w-auto sm:min-w-[16rem] sm:px-10 sm:py-5 sm:text-lg"
              >
                Aktuella upphandlingar
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {!isForening ? (
        <>
          <section className="border-t border-border bg-background">
            <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="max-w-xl">
                <p className="text-sm font-semibold text-primary-dark">
                  Var ni på styrelsemässan?
                </p>
                <h2 className="mt-1 text-lg font-semibold text-foreground">
                  Titta på plattformen i lugn och ro
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Ni landar på huvudsidan och kan bedöma om Styrelse-Navet passar
                  er — prova gärna gratis i 30 dagar när ni vill.
                </p>
              </div>
              <Link
                href={HUVUDSIDA_MASSA_QUERY}
                className="brf-knapp-neutral shrink-0 px-6 py-3 text-sm font-semibold"
              >
                Till huvudsidan (mässa)
              </Link>
            </div>
          </section>

          <div id="foreningsformation" className="scroll-mt-24" aria-hidden />
          <section
            id="skapa-forening"
            className="scroll-mt-24 border-t border-border bg-surface/80"
          >
            <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
              <div className="mb-6 max-w-2xl">
                <h2 className="mt-2 text-xl font-semibold text-foreground sm:text-2xl">
                  Skapa er förening — och börja använda plattformen
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Kom igång på några minuter. Gemensamma plattformsuppdateringar
                  slås ihop överallt — era ifyllda uppgifter behålls.
                </p>
              </div>
              <SkapaEllerTestinloggning kompakt />
            </div>
          </section>

          <section id="priser" className="scroll-mt-24 border-t border-border">
            <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
              <div className="mb-10 max-w-2xl">
                <h2 className="mt-2 text-2xl font-semibold text-foreground sm:text-3xl">
                  Börja gratis — väx när ni är redo
                </h2>
                <p className="mt-2 text-muted">
                  Testa plattformen utan kostnad. När ni ser värdet väljer ni
                  ettårsavtal — med {ARSAVTAL_RABATT_PROCENT}&nbsp;% rabatt mot
                  månadsdebitering. Er kostnad beror på antal lägenheter och
                  visas inne på föreningssidan när antalet är ifyllt.
                </p>
              </div>

              <div className="grid items-stretch gap-6 sm:grid-cols-2">
                <div className="flex h-full min-h-[18rem] flex-col rounded-2xl border border-border bg-panel p-6 shadow-sm sm:p-8">
                  <h3 className="mt-2 text-xl font-semibold text-foreground">
                    Prova gratis 30 dagar
                  </h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">
                    Testa underhållsplan, upphandling och övriga moduler utan
                    kostnad. Ingen kortuppgift krävs i demo — ni ser hur
                    plattformen passar er förening.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <TestforeningStartKnappar variant="pris" />
                  </div>
                </div>
                <div className="flex h-full min-h-[18rem] flex-col rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
                  <PublikPrisInfo />
                </div>

                <div className="flex h-full min-h-[18rem] flex-col rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
                  <h3 className="mt-2 text-xl font-semibold text-foreground">
                    Felanmälan till styrelsen
                  </h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">
                    Anmäl fel i er förening utan styrelseinloggning. Ni får
                    ärendenummer — status och historik hanteras av styrelsen och
                    förvaltaren.
                  </p>
                  <Link
                    href="/medlem"
                    className="mt-6 self-start rounded-lg border border-primary px-5 py-2.5 text-sm font-medium text-primary-dark hover:bg-panel-stark"
                  >
                    Medlemsportal
                  </Link>
                </div>
                <div className="flex h-full min-h-[18rem] flex-col rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
                  <h3 className="mt-2 text-xl font-semibold text-foreground">
                    Logga in till er förening
                  </h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">
                    Logga in gäller föreningar som har tecknat avtal. Testperioden
                    har en egen inloggning bredvid skapa förening.
                  </p>
                  <Link
                    href="/kund-login"
                    className="mt-6 self-start rounded-lg border border-primary px-5 py-2.5 text-sm font-medium text-primary-dark hover:bg-panel-stark"
                  >
                    Logga in till er BRF
                  </Link>
                </div>
                <MejlaLankStartRuta />

                <div className="flex h-full min-h-[18rem] flex-col rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
                  <h3 className="mt-2 text-xl font-semibold text-foreground">
                    Se och förstå funktionerna
                  </h3>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">
                    Korta scener visar hur underhållsplan, upphandling och
                    övriga moduler fungerar i praktiken. Tryck spela i rutan
                    bredvid.
                  </p>
                  <EjIBruk>Ingen riktig film än, bara textscener.</EjIBruk>
                  <p className="mt-6 text-sm text-primary-dark">
                    Demo utan ljud — ca 20 sekunder
                  </p>
                </div>
                <div
                  id="intro-film"
                  className="flex h-full min-h-[18rem] scroll-mt-24 flex-col overflow-hidden rounded-2xl border border-border bg-surface p-3 shadow-sm sm:p-4"
                >
                  <FilmDemo variant="public" layout="kort" />
                </div>
              </div>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <div className="max-w-xl">
              <div className="rounded-2xl border border-border bg-panel p-6 sm:p-8">
                <h2 className="mt-2 text-2xl font-semibold text-foreground">
                  Er kostnad
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Årsavtal med {ARSAVTAL_RABATT_PROCENT}&nbsp;% rabatt mot
                  månadsdebitering. Beloppet visas när antal lägenheter är
                  ifyllt.
                </p>
                <div className="mt-4">
                  <ForeningPrisPanel variant="hubb" />
                </div>
                <Link
                  href="/forening/teckna-avtal"
                  className="brf-knapp-gron mt-6 inline-flex px-5 py-2.5 text-sm"
                >
                  Teckna avtal och bli kund
                </Link>
                <p className="mt-3 text-xs text-muted">
                  När avtalet är godkänt loggar ni in via «Logga in till er BRF»
                  — endast er förenings uppgifter visas.
                </p>
              </div>
            </div>
          </section>

          <FilmDemo variant="forening" />
        </>
      )}

      {!isForening && <HuvudsidaPersonal />}
    </main>
  );
}
