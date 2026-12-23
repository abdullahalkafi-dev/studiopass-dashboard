"use client";

interface FilterSelectOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: FilterSelectOption[];
  placeholder: string;
  className?: string;
}

export function FilterSelect({ value, onChange, options, placeholder, className = "" }: FilterSelectProps) {
  return (
    <select
      value={value}
      aria-label={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`h-[45px] w-full min-w-0 rounded-lg border border-border bg-card px-[13px] text-[13px] font-medium text-foreground outline-none focus:border-ring max-[850px]:text-base ${className}`}
    >
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
