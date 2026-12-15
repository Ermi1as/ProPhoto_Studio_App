# ProPhoto Studio CS6 — Complete Full-Stack & Multi-Device Package

## Folder Structure
```text
ProPhoto_Studio_CS6/
└── app/
    └── latest/
        └── studio/
            ├── index.html                  # Self-contained Web App (Phone / Tablet / PC Auto-Detect)
            ├── web/
            │   ├── index.html              # Modular HTML Studio UI
            │   ├── css/
            │   │   └── styles.css          # CS6 Dark Theme + Responsive Phone/Tablet/PC Layouts
            │   └── js/
            │       └── app.js              # Full Editor Engine (.PSD/.PSB, Amharic Fonts, Barcode, A4 Sheets)
            ├── python/
            │   └── prophoto_desktop.py     # Python Tkinter + Pillow Desktop App & Local Server (--serve)
            ├── java/
            │   └── ProPhotoStudioCS6.java  # Java Swing Desktop Studio (.PSD/.PSB & 300 DPI Print)
            ├── cpp/
            │   └── fast_pixel_engine.cpp   # C++17 High-Speed RGBA Flood-Fill & Sharpen Kernel
            ├── run.sh                      # Interactive Multi-Language Launcher
            └── README.md
```

## Included Features
- **Automatic Device Detection (`Phone` / `Tablet` / `PC`):** Adapts layout, touch controls, pinch-to-zoom, and slide-up drawers automatically on phones, tablets, and desktops.
- **Amharic & Ethiopic Fonts (`አማርኛ`):** Embedded Google Web Fonts (`Noto Sans Ethiopic`, `Noto Serif Ethiopic`, `Abyssinica SIL`) plus `Nyala`, `Ebrima`, `Kefa`, `Power Geez`, `Visual Geez`, `GF Zemen`, `WashRa`, `Jiret`, and `Goffer`.
- **Crisp Barcode Generator:** Code-39 / ID barcode generator with customizable data, Amharic/English caption text, dimensions, direct layer insertion, and PNG export.
- **`.PSD` & `.PSB` (Large Document Format) Support:** Round-trip `.PSD` and `.PSB` saving/opening with automatic `.PSB` recovery fallback for oversized or complex `.PSD` files.
- **300 DPI Print Utilities:** Configurable A4 Passport Print Sheet and Dual-Sided Card A4 Print Sheet generators.
