"use client";

import { SEARCH_MAX } from "@devproof/shared";
import Form from "next/form";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { SearchFilters } from "@/lib/search-link";

/** Opens /search with the choices in the address, so a search can be shared as a link. */
export function SearchForm({ filters, tags }: { filters: SearchFilters; tags: string[] }) {
  const [values, setValues] = useState(filters);
  const [shown, setShown] = useState(filters);

  // The address changed without this form, such as with the back button. Show that search.
  if (JSON.stringify(shown) !== JSON.stringify(filters)) {
    setShown(filters);
    setValues(filters);
  }

  const change = (part: Partial<SearchFilters>) => setValues({ ...values, ...part });
  const options = tags.map((tag) => ({ value: tag, label: tag }));

  return (
    <Form action="/search" role="search" className="grid gap-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <Field id="q" label="Search in posts">
          <Input
            id="q"
            name="q"
            type="search"
            required
            maxLength={SEARCH_MAX}
            autoCapitalize="none"
            value={values.q}
            onChange={(event) => change({ q: event.target.value })}
          />
        </Field>
        <Button type="submit">Search</Button>
      </div>
      <div className="grid items-end gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,16rem)_auto] sm:justify-start">
        <Field id="tag" label="Tag">
          <Select
            id="tag"
            name="tag"
            options={[{ value: "", label: "All tags" }, ...options]}
            value={values.tag}
            onValueChange={(tag) => change({ tag })}
          />
        </Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 font-heading text-[1rem] font-semibold">
          <input
            type="checkbox"
            name="working"
            value="1"
            checked={values.workingOnly}
            onChange={(event) => change({ workingOnly: event.target.checked })}
            className="size-5 accent-primary"
          />
          Working code only
        </label>
      </div>
    </Form>
  );
}
