"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { cn } from "cn";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { fieldStyles } from "@/components/ui/input";

interface SelectProps {
  id: string;
  options: { value: string; label: string }[];
  /** The name in a form that is sent without JavaScript code of our own. */
  name?: string;
  /** Use value to control it, or defaultValue to let it keep its own choice. */
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  onValueChange?: (value: string) => void;
}

/** One choice from a short list. The label above it should be connected with `id`. */
export function Select({ id, options, placeholder, onValueChange, ...choice }: SelectProps) {
  return (
    <SelectPrimitive.Root
      items={options}
      {...choice}
      onValueChange={(value) => value !== null && onValueChange?.(value)}
    >
      <SelectPrimitive.Trigger
        id={id}
        className={cn(fieldStyles, "flex h-11 items-center justify-between gap-3 text-left")}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon>
          <ChevronDownIcon aria-hidden className="size-4 text-muted-foreground" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          alignItemWithTrigger={false}
          sideOffset={4}
          className="z-50 outline-none"
        >
          <SelectPrimitive.Popup className="max-h-(--available-height) w-(--anchor-width) overflow-y-auto rounded-lg border bg-popover py-1 shadow-popup outline-none data-open:animate-in data-open:fade-in-0">
            <SelectPrimitive.List>
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 outline-none data-highlighted:bg-muted data-highlighted:text-primary dark:data-highlighted:bg-border"
                >
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                  <SelectPrimitive.ItemIndicator>
                    <CheckIcon aria-hidden className="size-4" />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
