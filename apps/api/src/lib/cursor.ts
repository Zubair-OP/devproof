import { z } from "zod";

/** A place in a list that is sorted by date. The ID decides between two rows of the same moment. */
export interface DateCursor {
  date: Date;
  id: string;
}

/** Reads "date_id", as the list returned it. */
export const dateCursorSchema = z
  .string()
  .transform((value) => value.split("_"))
  .pipe(z.tuple([z.iso.datetime(), z.uuid()]))
  .transform(([date, id]): DateCursor => ({ date: new Date(date), id }));

export const toDateCursor = (date: Date, id: string) => `${date.toISOString()}_${id}`;
