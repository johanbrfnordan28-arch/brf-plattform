type DemoFilSparningNotisProps = {
  className?: string;
};

/** Var uppladdade filer hamnar: molnet om fillagringen är kopplad, annars webbläsaren. */
export function DemoFilSparningNotis({ className = "" }: DemoFilSparningNotisProps) {
  return (
    <p className={`text-xs text-muted ${className}`.trim()}>
      Utan molnlagring sparas filen bara i den här webbläsaren och syns inte på
      andra datorer.
    </p>
  );
}
