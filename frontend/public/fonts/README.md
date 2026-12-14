# Inter 4.1 (local asset)

Unmodified `web/InterVariable.woff2` from the official release:
https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip

Retrieved 2026-12-11. Font size: 352240 bytes.
SHA-256: `693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3`.

Copyright (c) 2016 The Inter Project Authors.
The complete SIL Open Font License 1.1 is included unchanged in `LICENSE.txt`.
Project: https://github.com/rsms/inter

The CSS build bundles this local file into Next's static assets. Builds and page
renders do not contact a font CDN. `font-display: swap` and system-font fallbacks
keep text available while the local asset loads or if it fails.
