import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/** Use these classes on a Link that should look like a button. */
export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-sm border border-transparent font-heading font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-[1.1em]",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/88",
        outline:
          "border-primary text-primary hover:bg-primary hover:text-primary-foreground active:bg-primary/88",
        ghost: "text-foreground hover:bg-muted hover:text-primary",
        destructive: "bg-broken text-background hover:bg-broken/88",
      },
      size: {
        default: "min-h-11 px-4.5 text-[1rem]",
        sm: "min-h-9 px-4 text-sm",
        icon: "size-11 text-[1.125rem]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
