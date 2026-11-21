import { forwardRef, type ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"button">;

// Original local wrapper: illustrates source ownership, not generated shadcn code.
export const SourceButton = forwardRef<HTMLButtonElement, Props>(
  function SourceButton({ type = "button", ...props }, ref) {
    return <button type={type} {...props} ref={ref} />;
  }
);
