"use client";

import React, { useState, forwardRef, useId } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { CONTROL } from "@/components/va/dialog";
import { cn } from "@/lib/utils";
import { evaluatePassword, PasswordCriteria } from "@/lib/validators/password";

export { evaluatePassword };
export type { PasswordCriteria };

const RULES: [keyof PasswordCriteria, string][] = [
  ["minLength", "At least 8 characters"],
  ["hasUpper", "One uppercase letter (A-Z)"],
  ["hasLower", "One lowercase letter (a-z)"],
  ["hasNumber", "One number (0-9)"],
  ["hasSpecial", "One symbol (!@#$%^&*)"],
];

export interface PasswordInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  showStrength?: boolean;
  showChecklist?: boolean;
  containerClassName?: string;
  hint?: string;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  (
    {
      label,
      error,
      showStrength = false,
      showChecklist = true,
      containerClassName = "",
      hint,
      className = "",
      required,
      id: customId,
      value: controlledValue,
      defaultValue,
      onChange,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = customId || generatedId;
    const [showPassword, setShowPassword] = useState(false);
    const [internalValue, setInternalValue] = useState<string>(
      typeof defaultValue === "string" ? defaultValue : ""
    );

    // Current value for evaluation
    const currentVal =
      controlledValue !== undefined
        ? String(controlledValue)
        : internalValue;

    const evaluation = evaluatePassword(currentVal);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (controlledValue === undefined) {
        setInternalValue(e.target.value);
      }
      if (onChange) {
        onChange(e);
      }
    };

    return (
      <div className={cn("grid min-w-0 gap-1", containerClassName)}>
        {label && (
          <label htmlFor={inputId} className="text-[13px] font-medium text-foreground">
            {label} {required && <span className="font-bold text-[#bf233c] dark:text-[#ff94a8]" aria-hidden="true">*</span>}
          </label>
        )}

        <div className="relative">
          <input
            {...props}
            ref={ref}
            id={inputId}
            type={showPassword ? "text" : "password"}
            value={controlledValue}
            defaultValue={defaultValue}
            onChange={handleChange}
            required={required}
            aria-invalid={error ? true : undefined}
            className={cn(CONTROL, "h-[45px] pr-12 [&::-ms-reveal]:hidden", className)}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-1 top-1 grid h-[37px] w-[41px] place-items-center rounded-lg text-muted-foreground hover:bg-tint hover:text-foreground"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>

        {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
        {error && <p role="alert" className="text-xs text-danger-ink">{error}</p>}

        {showStrength && currentVal.length > 0 && (
          <div className="mt-1.5 grid gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Password strength</span>
              <span className={`font-semibold ${evaluation.colorClass}`}>{evaluation.label}</span>
            </div>
            <div className="grid h-1.5 grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((level) => (
                <div key={level} className={`rounded-full ${evaluation.score >= level ? evaluation.barColor : "bg-border"}`} />
              ))}
            </div>
            {showChecklist && (
              <ul className="grid gap-x-3 gap-y-1.5 rounded-lg border border-border bg-background p-3 text-xs sm:grid-cols-2">
                {RULES.map(([key, text]) => {
                  const met = evaluation.criteria[key];
                  return (
                    <li key={key} className={cn("flex items-center gap-2", met ? "text-[#0b7a51] dark:text-[#6fdcb8]" : "text-muted-foreground")}>
                      {met ? <Check size={15} className="shrink-0" /> : <X size={15} className="shrink-0" />}
                      {text}
                      <span className="sr-only">{met ? "(done)" : "(missing)"}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    );
  }
);

PasswordInput.displayName = "PasswordInput";

interface LegacyPasswordStrengthInputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  label?: string;
  id?: string;
  disabled?: boolean;
  showChecklist?: boolean;
  error?: string;
  hint?: string;
  required?: boolean;
}

export function PasswordStrengthInput({
  value,
  onChange,
  placeholder = "Enter new password",
  label = "New password",
  id = "new-password",
  disabled = false,
  showChecklist = true,
  error,
  hint,
  required,
}: LegacyPasswordStrengthInputProps) {
  return (
    <PasswordInput
      id={id}
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      showStrength={true}
      showChecklist={showChecklist}
      error={error}
      hint={hint}
      required={required}
    />
  );
}
