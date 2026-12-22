"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";

export const Tabs = TabsPrimitive.Root;

export function TabsList(props: TabsPrimitive.List.Props) {
  return <TabsPrimitive.List className="flex flex-wrap gap-x-6 border-b" {...props} />;
}

export function TabsTrigger(props: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      className="-mb-px min-h-11 border-b-3 border-transparent font-heading text-[1rem] font-semibold whitespace-nowrap text-muted-foreground -outline-offset-2 hover:text-foreground data-active:border-primary data-active:text-foreground"
      {...props}
    />
  );
}

export function TabsContent(props: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel className="pt-5" {...props} />;
}
