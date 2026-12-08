# Changelog

## 1.4.0

### Added

- Send voice notes by media ID or URL with `sendAudio(to, media, { voice: true })`.
- With `validate: true`, check media sources, caption lengths, and the presence of an upload MIME type.

### Fixed

- Use the supplied MIME type for the multipart file when uploading a `Blob`, preserving its bytes.
