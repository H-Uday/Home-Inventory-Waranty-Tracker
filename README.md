# Home Inventory & Warranty Tracker

A simple browser-based app to track gadgets, purchase dates, and warranty expiry.

## Features

- Add item name, purchase date, and warranty period in months
- Automatically calculate warranty expiry date
- Highlight items in orange when the warranty expires within 30 days
- Persist inventory data in browser local storage
- Visual warranty progress bars (Green → Yellow → Red)
- Real-time search and category filtering
- Multi-currency cost tracking with total inventory value
- Upload receipt images or add receipt links
- **🆕 Automatic receipt text extraction (OCR)** — Extracts item name, price, and date from receipts
- CSV backup/export functionality
- Load sample test data with one click

## How Receipt OCR Works

1. Upload a receipt image when adding an item
2. The app automatically extracts:
   - **Item name** (detects product keywords)
   - **Price** (finds the highest dollar amount on the receipt)
   - **Purchase date** (recognizes multiple date formats)
3. Form fields are auto-filled for quick data entry
4. A status message shows what was extracted
5. Review and edit the auto-filled values before saving

## Run locally

1. Open `index.html` in your browser.
2. Click **"Load Samples"** to test with demo data, or add items manually using the form.
3. Upload a receipt image to auto-fill item details.
4. Items that expire in less than 30 days turn orange.
5. Search and filter by category or warranty status.
6. Export your inventory as CSV anytime.

## Testing with Demo Receipts

1. Open `demo-receipt.html` in your browser to generate a test receipt image.
2. Customize the receipt (change date, item name, store name).
3. Take a screenshot and upload it to test the OCR feature.
4. Watch the app auto-fill the form fields!

## Files

- `index.html` - Main app UI (includes Tesseract.js for OCR)
- `styles.css` - Styling
- `script.js` - App logic (storage, filtering, progress bars, CSV export, OCR extraction)
- `demo-receipt.html` - Demo receipt generator for testing
- `README.md` - This file

## Technical Details

- Uses **Tesseract.js** for OCR (client-side, no server required)
- Extracts and parses receipt text to identify:
  - Prices: Regex pattern for currency amounts ($XXX.XX format)
  - Dates: Multiple date format recognition (MM/DD/YYYY, Month DD YYYY, etc.)
  - Item names: Product keyword detection + fallback to longest meaningful line
- All processing happens in your browser for privacy
