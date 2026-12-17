# Stream Deck Hub

Update source for the Stream Deck Hub launcher.

- `manifest.json` - what the launcher reads (generated, do not edit by hand)
- `catalog.json`  - names, descriptions, versions (edit this)
- `files/`        - the plugin / tool files the launcher downloads (only changed files are fetched)
- `hub/hub.js`    - the launcher itself (it updates itself from here)
- `publish.py`    - run after changing files: regenerates `manifest.json` with checksums

Keep this repo **public** so the launcher can read it without a login.
