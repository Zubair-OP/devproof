# Design system: Workshop Manual

Chosen on 22 December 2026. The idea is a printed repair manual: strong headings, calm reading text, thick rules between sections, and an inspection stamp on every tested code block.

The values live in `apps/web/app/globals.css`. Components use token names only, never raw colors.

## Fonts

| Font                | Token          | Used for                                     |
| ------------------- | -------------- | -------------------------------------------- |
| Bricolage Grotesque | `font-heading` | Headings, buttons, labels, navigation        |
| Source Serif 4      | `font-sans`    | Reading text. This is the default font       |
| JetBrains Mono      | `font-mono`    | Code, file names and tags. Ligatures are off |

## Type scale

| Token       | Size | Used for                     |
| ----------- | ---- | ---------------------------- |
| `text-xs`   | 14px | Badge details                |
| `text-sm`   | 15px | Code, dates, helper text     |
| `text-base` | 18px | Post text, inputs            |
| `text-lg`   | 20px | Excerpt, intro line          |
| `text-xl`   | 23px | Logo, small headings         |
| `text-2xl`  | 26px | Post card titles, h2 in post |
| `text-3xl`  | 34px | Page title on phones         |
| `text-4xl`  | 54px | Page title on desktop        |

Post text stays inside `max-w-prose`, which gives 60 to 75 characters per line.

## Colors

| Token              | Light     | Dark      | Used for                          |
| ------------------ | --------- | --------- | --------------------------------- |
| `background`       | `#F4F6F1` | `#141814` | Page                              |
| `muted`            | `#E7EBE3` | `#1E241F` | Code blocks, hover, skeleton      |
| `popover`          | `#FBFCF9` | `#1E241F` | Dialog, select list, toast        |
| `foreground`       | `#1B211C` | `#E8ECE4` | Text and thick rules              |
| `muted-foreground` | `#566057` | `#9FAA9F` | Dates, tags, helper text          |
| `border`           | `#BFC8BC` | `#38423A` | Thin rules                        |
| `input`            | `#788378` | `#75817A` | Borders of form fields            |
| `primary`          | `#A33A0B` | `#FF9C66` | The one accent: actions and links |
| `working`          | `#1C6638` | `#7CCB92` | Working badge                     |
| `broken`           | `#A81E3B` | `#FF8FA3` | Broken badge, errors              |
| `unchecked`        | `#5A635B` | `#A7B0A6` | Not checked badge                 |

The accent is never used for a status. Status colors are never used for decoration.

The version diff uses `working` at 15% behind added lines and `broken` at 15% behind removed lines. A plus or minus sign and a hidden label say the same thing without color.

## Space, radius and shadow

- Spacing uses the Tailwind 4px scale. Sections are 32px apart on phones and 48px on desktop.
- `max-w-page` is 1056px, for the header and page content.
- Corners are nearly square: 2px for controls, 3px for the badge, 4px for popups.
- Only things that float above the page have a shadow: dialog, select list and toast.
- A 3px rule in the text color separates main parts. A 1px rule separates items.

## Verification badge

The signature element. It looks like an inspection stamp: an icon cell and a text cell inside a 2px frame.

| Status      | Icon  | Frame                   |
| ----------- | ----- | ----------------------- |
| Working     | Check | Solid, filled icon cell |
| Broken      | Cross | Solid, filled icon cell |
| Not checked | Dash  | Dashed, empty icon cell |

Icon, word and frame all change, so the badge never depends on color alone. It shows the real time of the last check and never says "checked today".

On a post page every runnable block has its own badge in a strip below the code, with a "Check details" button. The badge at the top of the post stands next to a summary in words, such as "3 of 4 examples working, 1 broken". A check that failed on our side is called "Could not check" and uses `unchecked`, never `broken`.

## Runnable block

A code block with Run, Reset and Copy in its header. Run is the only filled button and becomes Stop while the code runs.

- The code is plain text from the server first. The editor takes its place at the same size, so nothing moves.
- The console opens below a 3px rule after the first run. It always says in words what happened: Loading the sandbox, Running, Finished, Stopped, Stopped with an error, Stopped after 10 seconds, or The sandbox failed to load.
- Errors use `broken` and start with a word such as "Error" or "TypeError".
- Format errors in the post editor stand under their line, with a 3px `broken` rule on the left.

## Comments, likes and search

- Like and Bookmark are ghost buttons under the title and again after the text. When they are on, the icon is filled, so they do not depend on color alone. The label never changes.
- Report is only after the text, so it does not stand in the way of reading.
- Comments stay inside `max-w-prose` with a 1px rule between threads. Replies stand behind a 3px rule on the left.
- A comment that is still being sent says "Sending" where its date goes. When it fails, its text comes back into the form with the error below it.
- The photo in the header opens a menu with Bookmarks, Your posts, Dashboard, Settings and Log out. Admins also see Admin.
- Search has one form with visible labels. The search and its filters are in the address, so the link can be shared.

## Dashboard and admin

- Charts use `foreground` for the data and `border` for the grid. Only the chosen day uses `primary`, and `broken` stays for broken code.
- The line above the views chart shows the number of the chosen day, by pointer or arrow keys. "Show as a table" has the same numbers as text.
- Broken code stands first on the dashboard, because it is the only part that asks for work.
- Admin lists are rows with ghost buttons, like Your posts. Every serious action asks first, and its button names the action. An error stays in the dialog.
- Resolve and Dismiss do not ask, because "Open again" takes them back.

## States

- Loading: skeleton in the same shape as the content.
- Empty: one sentence about what is missing and one action.
- Error: what went wrong and how to try again, near the place where it happened.
- Success: a short toast.

## Interaction

- Every control is at least 44px high. Small buttons inside code blocks are 36px.
- Focus is a 2px accent outline with a gap.
- Color changes take 120ms. Popups fade in 120ms. Nothing moves when the user asks for reduced motion.
