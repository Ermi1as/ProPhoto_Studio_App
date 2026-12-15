#!/usr/bin/env python3
import os
import sys
import struct
import http.server
import socketserver
import webbrowser
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
from PIL import Image, ImageEnhance, ImageFilter, ImageTk, ImageOps


class ProPhotoDesktopApp:
    def __init__(self, root: tk.Tk):
        self.root = root
        self.root.title("ProPhoto Studio CS6 - Python Desktop Edition")
        self.root.geometry("1120x740")
        self.root.configure(bg="#282828")

        self.current_image: Image.Image | None = None
        self.history: list[Image.Image] = []
        self.history_index: int = -1
        self.tk_preview = None

        self._build_ui()
        self._bind_shortcuts()

    def _build_ui(self):
        top_bar = tk.Frame(self.root, bg="#1e1e1e", height=38, padx=8, pady=5)
        top_bar.pack(fill=tk.X)

        btn_style = {"bg": "#3d3d3d", "fg": "#ffffff", "relief": tk.FLAT, "padx": 10, "pady": 4, "font": ("Segoe UI", 9)}
        accent_style = {"bg": "#2d74da", "fg": "#ffffff", "relief": tk.FLAT, "padx": 12, "pady": 4, "font": ("Segoe UI", 9, "bold")}

        tk.Label(top_bar, text="Ps CS6", bg="#001d34", fg="#36a9ff", font=("Segoe UI", 10, "bold"), padx=6, pady=2).pack(side=tk.LEFT, padx=(0, 10))
        tk.Button(top_bar, text="Open Photo (Ctrl+O)", command=self.open_image, **btn_style).pack(side=tk.LEFT, padx=3)
        tk.Button(top_bar, text="Undo (Ctrl+Z)", command=self.undo, **btn_style).pack(side=tk.LEFT, padx=3)
        tk.Button(top_bar, text="Redo (Ctrl+Shift+Z)", command=self.redo, **btn_style).pack(side=tk.LEFT, padx=3)
        tk.Button(top_bar, text="Auto White BG", command=self.clean_white_background, **btn_style).pack(side=tk.LEFT, padx=3)
        tk.Button(top_bar, text="Sharpen", command=self.sharpen_image, **btn_style).pack(side=tk.LEFT, padx=3)
        tk.Button(top_bar, text="A4 Passport Sheet", command=self.generate_a4_passport, **accent_style).pack(side=tk.LEFT, padx=6)
        tk.Button(top_bar, text="Save .PSB", command=lambda: self.export_ps_container(True), **btn_style).pack(side=tk.RIGHT, padx=3)
        tk.Button(top_bar, text="Save .PSD", command=lambda: self.export_ps_container(False), **btn_style).pack(side=tk.RIGHT, padx=3)
        tk.Button(top_bar, text="Export PNG (Ctrl+S)", command=self.export_image, **btn_style).pack(side=tk.RIGHT, padx=3)

        main_frame = tk.Frame(self.root, bg="#1a1a1a")
        main_frame.pack(fill=tk.BOTH, expand=True)

        self.canvas = tk.Canvas(main_frame, bg="#1a1a1a", highlightthickness=0)
        self.canvas.pack(side=tk.LEFT, fill=tk.BOTH, expand=True, padx=16, pady=16)

        right_panel = tk.Frame(main_frame, bg="#323232", width=260, padx=12, pady=12)
        right_panel.pack(side=tk.RIGHT, fill=tk.Y)
        right_panel.pack_propagate(False)

        tk.Label(right_panel, text="A4 PASSPORT SETTINGS", bg="#323232", fg="#ffffff", font=("Segoe UI", 9, "bold")).pack(anchor="w", pady=(0, 8))

        self.cols_var = tk.IntVar(value=6)
        self.rows_var = tk.IntVar(value=1)
        self.top_margin_var = tk.IntVar(value=20)
        self.tol_var = tk.IntVar(value=40)

        self._add_spin_row(right_panel, "Columns:", self.cols_var, 1, 8)
        self._add_spin_row(right_panel, "Rows:", self.rows_var, 1, 6)
        self._add_spin_row(right_panel, "Top Margin (px):", self.top_margin_var, 0, 300)
        self._add_spin_row(right_panel, "White BG Tolerance:", self.tol_var, 5, 120)

        ttk.Separator(right_panel, orient="horizontal").pack(fill=tk.X, pady=12)
        tk.Label(right_panel, text="QUICK ADJUSTMENTS", bg="#323232", fg="#ffffff", font=("Segoe UI", 9, "bold")).pack(anchor="w", pady=(0, 8))

        tk.Button(right_panel, text="+ Brightness", command=lambda: self.adjust_tone(1.12, 1.0), **btn_style).pack(fill=tk.X, pady=3)
        tk.Button(right_panel, text="- Brightness", command=lambda: self.adjust_tone(0.90, 1.0), **btn_style).pack(fill=tk.X, pady=3)
        tk.Button(right_panel, text="+ Contrast", command=lambda: self.adjust_tone(1.0, 1.15), **btn_style).pack(fill=tk.X, pady=3)
        tk.Button(right_panel, text="Auto Enhance", command=self.auto_enhance, **btn_style).pack(fill=tk.X, pady=3)

        self.status_var = tk.StringVar(value="Ready — Open a photo to begin")
        status_bar = tk.Label(self.root, textvariable=self.status_var, bg="#1e1e1e", fg="#9a9a9a", anchor="w", padx=10, font=("Segoe UI", 9))
        status_bar.pack(fill=tk.X)

    def _add_spin_row(self, parent, label_text, var, min_v, max_v):
        row = tk.Frame(parent, bg="#323232")
        row.pack(fill=tk.X, pady=3)
        tk.Label(row, text=label_text, bg="#323232", fg="#d8d8d8", font=("Segoe UI", 9)).pack(side=tk.LEFT)
        tk.Spinbox(row, from_=min_v, to=max_v, textvariable=var, width=6, bg="#1f1f1f", fg="#ffffff", relief=tk.FLAT).pack(side=tk.RIGHT)

    def _bind_shortcuts(self):
        self.root.bind("<Control-o>", lambda e: self.open_image())
        self.root.bind("<Control-s>", lambda e: self.export_image())
        self.root.bind("<Control-z>", lambda e: self.undo())
        self.root.bind("<Control-Shift-Z>", lambda e: self.redo())
        self.root.bind("<Control-y>", lambda e: self.redo())

    def _push_history(self, img: Image.Image, label: str):
        if self.history_index < len(self.history) - 1:
            self.history = self.history[: self.history_index + 1]
        self.history.append(img.copy())
        if len(self.history) > 20:
            self.history.pop(0)
        self.history_index = len(self.history) - 1
        self.current_image = img.copy()
        self._render_canvas()
        self.status_var.set(f"{label} | Dimensions: {img.width} x {img.height} px (300 DPI)")

    def undo(self):
        if self.history_index > 0:
            self.history_index -= 1
            self.current_image = self.history[self.history_index].copy()
            self._render_canvas()
            self.status_var.set(f"Undo -> Step {self.history_index + 1}/{len(self.history)}")

    def redo(self):
        if self.history_index < len(self.history) - 1:
            self.history_index += 1
            self.current_image = self.history[self.history_index].copy()
            self._render_canvas()
            self.status_var.set(f"Redo -> Step {self.history_index + 1}/{len(self.history)}")

    def _render_canvas(self):
        if not self.current_image:
            return
        self.canvas.update_idletasks()
        cw = max(300, self.canvas.winfo_width() - 20)
        ch = max(300, self.canvas.winfo_height() - 20)
        preview = ImageOps.contain(self.current_image, (cw, ch), Image.Resampling.LANCZOS)
        self.tk_preview = ImageTk.PhotoImage(preview)
        self.canvas.delete("all")
        self.canvas.create_image(cw // 2 + 10, ch // 2 + 10, image=self.tk_preview, anchor=tk.CENTER)

    def export_ps_container(self, is_psb: bool):
        if not self.current_image:
            return
        ext = ".psb" if is_psb else ".psd"
        out_path = filedialog.asksaveasfilename(defaultextension=ext, filetypes=[(f"Photoshop ({ext.upper()})", f"*{ext}")])
        if not out_path:
            return
        w, h = self.current_image.size
        version = 2 if is_psb else 1
        rgb = self.current_image.convert("RGB")
        r_bytes = rgb.tobytes("raw", "R")
        g_bytes = rgb.tobytes("raw", "G")
        b_bytes = rgb.tobytes("raw", "B")
        header = struct.pack(">4sH6sIIHH", b"8BPS", version, b"\x00" * 6, h, w, 8, 3)
        blocks = struct.pack(">IIIH", 0, 0, 0, 0)
        with open(out_path, "wb") as f:
            f.write(header + blocks + r_bytes + g_bytes + b_bytes)
        self.status_var.set(f"Saved {ext.upper()}: {out_path}")

    def open_image(self):
        path = filedialog.askopenfilename(filetypes=[("Photoshop & Image Files", "*.psd *.psb *.png *.jpg *.jpeg *.webp *.bmp")])
        if not path:
            return
        img = Image.open(path).convert("RGB")
        self.history.clear()
        self.history_index = -1
        self._push_history(img, f"Opened: {os.path.basename(path)}")

    def clean_white_background(self):
        if not self.current_image:
            return
        img = self.current_image.copy()
        w, h = img.size
        pixels = img.load()
        sr, sg, sb = pixels[0, 0]
        tol = self.tol_var.get()

        visited = set()
        stack = [(0, 0), (w - 1, 0)]
        while stack:
            x, y = stack.pop()
            if (x, y) in visited or not (0 <= x < w and 0 <= y < h):
                continue
            visited.add((x, y))
            r, g, b = pixels[x, y]
            if abs(r - sr) + abs(g - sg) + abs(b - sb) <= tol * 3:
                pixels[x, y] = (255, 255, 255)
                stack.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])

        self._push_history(img, "Auto White Background")

    def adjust_tone(self, brightness: float, contrast: float):
        if not self.current_image:
            return
        img = ImageEnhance.Brightness(self.current_image).enhance(brightness)
        img = ImageEnhance.Contrast(img).enhance(contrast)
        self._push_history(img, "Tone Adjusted")

    def sharpen_image(self):
        if not self.current_image:
            return
        img = self.current_image.filter(ImageFilter.UnsharpMask(radius=1.5, percent=135, threshold=2))
        self._push_history(img, "Smart Sharpen")

    def auto_enhance(self):
        if not self.current_image:
            return
        img = ImageOps.autocontrast(self.current_image, cutoff=1)
        img = img.filter(ImageFilter.UnsharpMask(radius=1.2, percent=120, threshold=2))
        self._push_history(img, "Auto Enhance")

    def generate_a4_passport(self):
        if not self.current_image:
            messagebox.showinfo("ProPhoto Studio", "Please open a photo first.")
            return

        a4_w, a4_h = 2480, 3508
        sheet = Image.new("RGB", (a4_w, a4_h), (255, 255, 255))

        cols = max(1, self.cols_var.get())
        rows = max(1, self.rows_var.get())
        top_margin = max(0, self.top_margin_var.get())
        side_margin = 40
        gap = 16

        slot_w = (a4_w - side_margin * 2 - gap * (cols - 1)) // cols
        slot_h = int(slot_w * 1.285)

        fitted = ImageOps.contain(self.current_image, (slot_w, slot_h), Image.Resampling.LANCZOS)
        bordered = ImageOps.expand(fitted, border=2, fill=(170, 170, 170))

        for r in range(rows):
            for c in range(cols):
                sx = side_margin + c * (slot_w + gap) + (slot_w - bordered.width) // 2
                sy = top_margin + r * (slot_h + gap) + (slot_h - bordered.height) // 2
                sheet.paste(bordered, (sx, sy))

        self._push_history(sheet, f"A4 Passport Print Sheet ({rows}x{cols})")

    def export_image(self):
        if not self.current_image:
            return
        out_path = filedialog.asksaveasfilename(defaultextension=".png", filetypes=[("PNG Image", "*.png"), ("JPEG Image", "*.jpg")])
        if out_path:
            self.current_image.save(out_path, dpi=(300, 300), quality=96)
            self.status_var.set(f"Saved: {out_path}")


def launch_web_server(port: int = 8080):
    web_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web")
    os.chdir(web_dir)
    handler = http.server.SimpleHTTPRequestHandler
    with socketserver.TCPServer(("", port), handler) as httpd:
        url = f"http://localhost:{port}/index.html"
        print(f"Serving ProPhoto Studio CS6 Web App at {url}")
        webbrowser.open(url)
        httpd.serve_forever()


if __name__ == "__main__":
    if "--serve" in sys.argv:
        launch_web_server()
    else:
        root = tk.Tk()
        app = ProPhotoDesktopApp(root)
        root.mainloop()
