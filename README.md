# BigQuery Release Pulse 🚀

A modern, high-fidelity web application built with Python Flask and plain vanilla HTML, JavaScript, and CSS. This dashboard aggregates, parses, and styles Google BigQuery release notes and provides an interactive panel to draft and compose tweets about updates.

## Features

- **Granular Parsing**: Parses the raw Atom XML feed and splits multi-topic date entries into discrete updates (Features, Changes, Issues, Announcements).
- **Premium Aesthetics**: Styled with a deep space dark theme, glowing background gradients, glassmorphism, and responsive layout.
- **Search & Filters**: Instantly search updates by keywords, filter by categories, and sort by date.
- **Tweet Composer**: 
  - Mock X/Twitter card preview with real-time character counting.
  - Twitter URL wrapping counting rules (URLs counted as 23 characters).
  - Auto-drafting template with smart truncation.
  - **AI Shorten** mode to generate a concise, single-sentence tweet draft.
  - Quick emoji injection.
- **Live Sync**: Refresh button with spinner animation that pulls fresh data directly from Google's servers.
- **Toast Notifications**: Built-in micro-feedbacks for user actions.

## File Structure

- [app.py](file:///C:/Srujith/Fun/5%20day%20vibecoding/agy-cli-projects/app.py) - Flask backend, feed aggregator & HTML parser.
- [requirements.txt](file:///C:/Srujith/Fun/5%20day%20vibecoding/agy-cli-projects/requirements.txt) - Python dependencies list.
- [templates/index.html](file:///C:/Srujith/Fun/5%20day%20vibecoding/agy-cli-projects/templates/index.html) - Application frontend wrapper.
- [static/css/style.css](file:///C:/Srujith/Fun/5%20day%20vibecoding/agy-cli-projects/static/css/style.css) - Vanilla CSS styling and animations.
- [static/js/main.js](file:///C:/Srujith/Fun/5%20day%20vibecoding/agy-cli-projects/static/js/main.js) - App interaction logic and X Web Intent generator.

## Getting Started

1. **Activate Virtual Environment**:
   ```bash
   # Powershell
   .\venv\Scripts\Activate.ps1
   ```

2. **Run Server**:
   ```bash
   python app.py
   ```

3. **View in Browser**:
   Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your browser.
