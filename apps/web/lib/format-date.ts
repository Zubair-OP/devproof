const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

/** Date and time in the reader's own time zone. Only for parts that load in the browser. */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
