# Annamalai Super Market Billing App

## Phase 1: Planning and Setup
- [x] Initialize React + Vite project (`annamalai-billing`)
- [x] Setup initial folder structure (components, pages, services, styles)
- [x] Finalize Vanilla CSS design system (colors, typography for a premium look)

## Phase 2: Core Components & Product Master
- [x] Create layout/navigation (Billing vs Master)
- [x] Implement Product Master UI (Form to add products)
- [x] Implement local storage / IndexedDB for storing products
  - Fields: Name, Price, Barcode/QR, SGST, CGST
- [x] Display product list

## Phase 3: Billing & Voice Integration
- [x] Create Billing Dashboard UI
- [x] Implement Web Speech API for Tamil voice input (`ta-IN`)
- [x] Implement Voice NLP/Matching Logic (mapping Tamil voice text like "vella ulunthu" to "white gram" and extracting quantities like "1 kilo")
- [x] Implement manual product search/selection (fallback)

## Phase 4: Invoice & Print
- [x] Implement Cash Given / Balance Given calculation
- [x] Create Print Invoice component (Annamalai Super Market branding)
- [x] Implement Print functionality
- [x] Finalize and Polish UI/Animations (Premium look)

## Phase 5: Build
- [x] Build for Web
- [ ] Discuss Windows application packaging (Electron / PWA)
