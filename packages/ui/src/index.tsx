import type { CSSProperties, MouseEvent, ReactNode } from "react";
import "./ui.css";

interface ButtonProps {
  variant?: "primary" | "ghost";
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  style?: CSSProperties;
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  children: ReactNode;
}

export function Button({
  variant = "primary",
  type = "button",
  disabled,
  style,
  onClick,
  children,
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      style={style}
      onClick={onClick}
      className={`algo-btn algo-btn--${variant}`}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`algo-card ${className}`}>{children}</div>;
}

export function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="algo-field">
      <span className="algo-field__label">{label}</span>
      {children}
      {hint && !error && <span className="algo-field__hint">{hint}</span>}
      {error && (
        <span className="algo-field__error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}
