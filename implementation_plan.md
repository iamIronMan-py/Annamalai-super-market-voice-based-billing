# Annamalai Super Market Billing App

Goal: Build a React web application for billing with a premium UI, Product Master, and Tamil Voice Input to automatically add items to the invoice. The app will be designed as a web application but can be packaged as a Windows application (e.g., via Electron or PWA) later.

## User Review Required
> [!IMPORTANT]
> - **Voice Input Limitations**: Web Speech API is dependent on the browser. Google Chrome has the best support for `ta-IN` (Tamil) voice recognition. Please ensure you run this application in Google Chrome or Edge.
> - **Windows Application**: We will build this as a React Web App first. If you specifically need a `.exe` installer right now, we can wrap it using Electron later, but running it in the browser as a PWA is often sufficient. Do you want me to set up Electron immediately, or just the React web app first?
> - **Tamil to English Mapping**: The app will need a dictionary to map recognized Tamil text (e.g., "vella ulunthu oru kilo") to English products ("White Gram", quantity: 1). We will build a basic fuzzy matcher.

## Proposed Changes

### Project Setup
- We will initialize a React project using Vite in `C:\Users\acer\.gemini\antigravity\scratch\annamalai-billing`.
- We will use **Vanilla CSS** for styling, prioritizing a sleek, premium, and dynamic design.

### Components / Pages
- **Navigation/Layout**: Sidebar or Topbar routing between "Billing" and "Product Master".
- **Product Master (`/master`)**:
  - UI to add products with `Name`, `Price`, `Barcode/QR Code`, `SGST (%)`, `CGST (%)`.
  - The records will be kept in the browser's Local Storage or IndexedDB so they persist between reloads.
- **Billing (`/`)**:
  - **Tamil Voice Recognition Button**: Uses `webkitSpeechRecognition` configured for `ta-IN`.
  - **Invoice Table**: Lists added items, quantities, price, SGST, CGST, and Total.
  - **Payment Section**: Tracks "Total Amount", "Cash Given", and auto-calculates "Balance".
  - **Print Button**: Opens a clean, print-friendly invoice layout.

### Voice Processing Logic
A service module that:
1. Listens to speech.
2. Normalizes text (e.g., converting Tamil numbers to digits if needed).
3. Extracts product names and matches them against the Product Master.
4. Extracts quantities (e.g., "1 kilo", "arai kilo").

## Verification Plan
### Automated Tests
- We'll run `npm run dev` and ensure the application boots correctly.
### Manual Verification
- We will add a few products into the Product Master.
- We will turn on the microphone, speak a Tamil phrase (e.g., "1 kilo vella ulunthu"), and verify it correctly adds "White Gram - 1kg" to the invoice.
- We will enter "Cash Given" and check the "Balance".
- We will verify the Print screen displays "Annamalai super market".
