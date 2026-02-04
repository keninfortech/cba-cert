# KNCCI Certificate Generator (GitHub Pages)

This is a **fully client-side** certificate generator portal designed for GitHub Pages (no server).

## What it does
- Enter participant details: **Name, National ID, County, Courses, Dates**
- Blocks duplicates by **National ID**
- Generates PDFs using a **template PDF** and overlays:
  - **Serial number**
  - **Participant name (centered)**
- Downloads a **ZIP** grouped by **County** folders
- Saves your participant queue in the browser (localStorage)

> **Important:** Browsers cannot write files into your PC folders. You will download a ZIP and choose where to save it.

## Setup (1 minute)
1. Put your blank certificate template here:
   - `assets/template.pdf`
2. Upload the whole folder to a GitHub repo.

## Enable GitHub Pages
1. GitHub repo → **Settings** → **Pages**
2. Source: **Deploy from a branch**
3. Branch: `main` and folder `/root`
4. Save. Open the provided Pages URL.

## Notes
- Courses and Dates are stored for management/export, but NOT printed by default.
  - If you want them printed on the certificate, you need to provide the exact coordinates (x,y) for those fields.
