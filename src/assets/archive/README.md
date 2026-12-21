# How to add images to the site

Just drop image files (`.jpg`, `.jpeg`, `.png`, `.webp`, or `.avif`) into any subfolder here:

- `editorial/`
- `faces/`
- `paint/`
- `flash/`
- `signal/`
- `renders/`

## Rules
- **Instant appearance:** New images automatically appear at the top of the **Archive** page and in the scrolling **Contact Sheet** on the home page—no code edits needed.
- **Auto title:** The filename becomes the title (`midnight-runner.webp` → **Midnight Runner**).
- **New categories:** Create a new subfolder (for example `posters/`) and drop images inside to automatically add a **Posters** filter button.
- **Side-by-side pairs (diptychs):** Name two images `<name>__left.jpg` and `<name>__right.jpg` in the same folder to render them flush side-by-side in the grid, contact sheet, and lightbox.
- **Preview / publish:** Run `npm run dev` to preview live or `npm run build` to rebuild `dist/`.
