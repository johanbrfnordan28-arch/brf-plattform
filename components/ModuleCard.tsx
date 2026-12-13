import Link from "next/link";

type ModuleCardProps = {
  title: string;
  description: string;
  href?: string;
};

const radKlass =
  "group grid content-start gap-x-6 gap-y-1 border-b border-border py-5 sm:grid-cols-[12rem_1fr]";

/** En rad i modulregistret («porttavlan»). Läggs i ett grid utan radavstånd. */
export function ModuleCard({ title, description, href }: ModuleCardProps) {
  const body = (
    <>
      <h3
        className={`font-serif text-xl font-semibold ${
          href
            ? "text-primary-dark underline-offset-4 group-hover:underline"
            : "text-foreground"
        }`}
      >
        {title}
      </h3>
      <p className="text-sm leading-relaxed text-muted">{description}</p>
    </>
  );

  if (!href) {
    return <div className={radKlass}>{body}</div>;
  }

  return (
    <Link href={href} className={`${radKlass} transition-colors hover:bg-panel`}>
      {body}
    </Link>
  );
}
