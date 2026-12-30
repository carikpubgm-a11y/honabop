import Link from "next/link";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

export type ButtonTone = "primary" | "secondary" | "quiet" | "light" | "ghost";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 py-2.5 text-center font-semibold leading-tight transition-colors disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50";

const tones: Record<ButtonTone, string> = {
  primary: "bg-measure text-white hover:bg-measure-deep",
  secondary: "border border-graphite bg-transparent text-graphite hover:bg-graphite hover:text-paper",
  quiet: "text-graphite underline decoration-line decoration-2 underline-offset-4 hover:decoration-graphite",
  /* On dark and ember scenes. */
  light: "bg-paper text-graphite hover:bg-white focus-visible:outline-paper",
  ghost: "border border-paper/60 text-paper hover:bg-paper hover:text-graphite focus-visible:outline-paper",
};

export const buttonClass = (tone: ButtonTone = "primary", className?: string) => cx(base, tones[tone], className);

type ButtonProps = ComponentProps<"button"> & { tone?: ButtonTone };
export function Button({ tone, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClass(tone, className)} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { tone?: ButtonTone };
export function ButtonLink({ tone, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClass(tone, className)} {...props} />;
}
