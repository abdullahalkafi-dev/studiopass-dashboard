import { cn } from "@/lib/utils";

const VALUE = ["text-[#3385ef]", "text-[#ef5878]", "text-[#e87928]"];

/** Small counters with a coloured top edge. `fill` stretches them across the page. */
export function Counters({ items, fill, className }: { items: { label: string; value: string }[]; fill?: boolean; className?: string }) {
  return (
    <ul className={cn("mb-[18px] grid gap-3.5 max-sm:grid-cols-2 max-sm:gap-1.5", fill ? "grid-cols-[repeat(auto-fit,minmax(155px,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(200px,1fr))]", className)}>
      {items.map((item, i) => (
        <li key={item.label} className={cn("rounded-xl border border-t-[3px] border-border bg-card px-[19px] py-[17px] text-[13px] font-medium text-muted-foreground max-sm:p-2.5 max-sm:last:odd:col-span-2", i % 2 ? "border-t-[#d4a448]" : "border-t-[#5475a3]")}>
          {item.label}
          <strong className={cn("mt-1.5 block text-[26px] font-semibold leading-[39px] tracking-[-0.7px] tabular-nums [overflow-wrap:anywhere]", VALUE[Math.min(i, VALUE.length - 1)])}>{item.value}</strong>
        </li>
      ))}
    </ul>
  );
}
