# Fresnel Periscope (G0727)

A 2D coastal horror puzzle game built with HTML5, CSS3, Vanilla JavaScript, and the HTML5 Canvas 2D API.

## Phase 01 — Initial Project Setup

This initial phase establishes the project structure, responsive game viewport, dark coastal lighthouse atmosphere on Canvas 2D, and a basic game initialization system.

### Project Structure

```text
Fresnel_Periscope/
├── index.html
├── style.css
├── README.md
├── .gitignore
├── src/
│   └── main.js
└── assets/
    ├── images/
    ├── sounds/
    └── fonts/
```

### Technology Stack

- **HTML5** — Semantic viewport and canvas container
- **CSS3** — Responsive desktop/mobile layout and atmospheric UI styling
- **Vanilla JavaScript (ES Modules)** — Modular initialization and render loop
- **HTML5 Canvas 2D** — Procedural dark coastal lighthouse atmosphere

### Running Locally

Because `src/main.js` is loaded as an ES module (`type="module"`), serve the project over HTTP rather than opening `index.html` directly via `file://`:

Using Python:

```bash
python -m http.server 8080
```

Or using Node.js:

```bash
npx serve .
```

Then open `http://localhost:8080` (or the port shown in your terminal) in a modern browser.
