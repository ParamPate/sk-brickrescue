# SK Brickhouse

Take a photo of loose LEGO pieces and SK Brickhouse tells you what each piece is and which sets they could come from. The browser finds and crops every piece in the photo, sends each crop to Brickognize for a part ID and colour, and shows the photo, the identified parts and the three best set matches side by side. It can also check a pile against one set and list what is missing.

## Start it in five steps

You need [Node.js](https://nodejs.org/) 20.19 or newer (22.12+ also works) and Git. Check your Node version with `node -v`.

1. Download the code:

   ```sh
   git clone https://github.com/ParamPate/sk-brickrescue.git
   ```

2. Go into the folder:

   ```sh
   cd sk-brickrescue
   ```

3. Install the packages:

   ```sh
   npm ci
   ```

4. Build the LEGO catalog. This downloads Rebrickable's public data files (no account needed) and writes them to `public/catalog/`. Run it once on a fresh copy, and again whenever you want newer sets:

   ```sh
   npm run catalog
   ```

5. Start the app:

   ```sh
   npm run dev -- --port 5174
   ```

Then open [localhost:5174](http://localhost:5174/) in your browser. Scanning works straight away.

**Optional: Rebrickable API key.** Only **Verify set** uses it, to load a set's newest part list. Without it, Verify set uses the local catalog from step 4. To add one, create a file called `.env.local` in the project folder with this line:

```sh
VITE_REBRICKABLE_API_KEY=your_key
```

Get a free key at [rebrickable.com/api](https://rebrickable.com/api/). `.env.local` is never committed, but `VITE_` values are bundled into the browser code, so anyone who can open a deployed copy of the site can read the key.

## What it does, with evidence

- **Finds many pieces in one photo.** On our main test photo (about 55 pieces on a table), the detector draws about 50 boxes. 
- **Identifies up to four pieces at the same time.** Pieces are sent to Brickognize in parallel (`CONCURRENCY = 4` in `src/services/batch.svelte.ts`), and Brickognize returns BrickLink part and colour IDs with a confidence for each.
- **Covers the whole LEGO catalog, offline.** The catalog built on 11 Dec 2026 holds 18,765 sets, 40,180 parts and 275 colours. Set matching runs in the browser against every set's full inventory.
- **Flags what needs a human look.** Any part or colour below 80% confidence is marked for review, the same threshold as the desktop Part Recognition app.
- **Does not lose work.** The batch saves to the browser about every 0.4 seconds, even in the middle of a scan, so a reload keeps it. A photo scanned before is answered from saved responses without uploading it again.
- **Handles Brickognize failures.** A timeout (30 seconds) or a server error marks the piece as failed, and **Retry failed** sends it again. If Brickognize changes its reply format, pieces show an error, never a false "No match".
- **Is tested.** 48 unit tests and 9 browser tests (Playwright) all pass. CI runs them, along with the Svelte check and lint, on every push to `main`.

## Scan and review

1. Spread the pieces apart on a plain, light surface and take photos. Choose **Scan Photos** to upload one or more photos, **Add Folder** to load a whole folder, or **Start Camera** to scan a live view (tap or press Space). A close-up of a single piece is sent as one image.
2. Every piece appears under **Recognition Results** with its part, colour, part confidence and colour confidence. Filter the list by Suggested checks, Part check, Color check, Ready or Unidentified.
3. Click a piece (in the list, on the shelf, or its numbered box on the photo) to review it:
   - compare the photo with the BrickLink catalog image;
   - check or change the colour (limited to the colours BrickLink lists for that part, when available);
   - pick another Brickognize candidate when there is one;
   - **Rescan Part** with a camera photo or an uploaded photo, then keep the original or use the rescan;
   - **Approve & Next** (Enter; arrow keys move between pieces), **Open BrickLink**, or **Delete piece**.
4. Export the batch with **Export CSV** (the same columns as the desktop `brickognize_results.csv`, ready for the Set Verification app's Brickognize import) or **Export Excel** (Dashboard, Batch Results, Manual Reviews, API Audit, Instructions). **More** also downloads the raw API responses and review decisions as JSON, and imports a results CSV from this app or the desktop app.
5. Select a suggested set to open its full inventory. Each part line shows found and needed pieces, missing lines first. Use **+** and **−** to count pieces by hand. When scanned pieces match the set's parts in another colour (common under dim light), **Fix colors using this set** recolours them to the set's colour and logs each change as a corrected colour review, so the CSV is right for the Set Verification app.
6. Choose **New batch** to download the results and start over, or to discard them.

## Verify a set

Choose **Verify set** in the header to check your scanned pieces against one set (the web version of the desktop Set Verification app).

1. Scan the photos or folder for the set you want to check, then type that set's number or part of its name and pick it from the suggestions. A number without a suffix gets `-1` added, so `12345` means `12345-1`. Press <kbd>/</kbd> to jump to the search box.
2. The part list comes from the Rebrickable API (minifigure parts included, spares left out) and is cached for a day. Without an API key, or offline, the local catalog is used.
3. The report updates as you scan or change counts: **Missing**, **Extra** (more than the set needs), **Not in set** and **Complete**. Use **+ / −** on a line to fix a count, add a bag note to missing lines, and tick **Removed** on extra lines as you clear them off the table.
4. **Possible substitutes** lists pieces you have that are a mold variation or an alternative of a part the set is short of, in the same colour (Rebrickable relationship types M and A, the same rule as the desktop app). Parts that only look alike, such as a round plate and a round tile, are never offered. Nothing counts until you accept it, and you can never use more pieces than you have or fill more than the set is missing.
5. Export the **Report CSV** or a **BrickLink wanted list** (XML) of the missing pieces.

## How the scan works

- **Find pieces.** On a pale surface the browser marks dark or saturated pixels as pieces. On a dark table it compares each pixel with the table around it, which also ignores soft shadows. It then groups touching pixels and crops each group. Uploaded photos and camera taps both use this step, so one tap can scan several pieces. Pieces that touch can end up in one box, and pale pieces can blend into a white background.
- **Identify parts and colours.** Up to four pieces at a time go to Brickognize's search endpoint. Browsers cannot call it directly, so it goes through a same-origin proxy: `/api/brickognize` (and `/api/bricklink-colors` for part colour lists) is proxied by Vite in development and by the rewrites in `vercel.json` in production. On a host without those rewrites, the app uses Brickognize's public parts endpoint and estimates colour in the browser.
- **Rank sets.** The browser compares your pieces with every set's full inventory, ignoring colour, because recognition reads shapes far better than colours. Mold variants, prints and alternates count as the same part, rarer parts count for more, and quantities are capped at what each set holds. The score combines how much of your pile the set contains with how much of the set you found, so a big set does not win just because it contains common pins.

## Checks

```sh
npm run check        # Svelte and TypeScript
npm test             # unit tests
npx oxlint src e2e   # lint
npx playwright test  # browser tests
```
