# Everything EvenHub

AI development skills for **Even Realities G2 smart glasses** apps. Provides 13 AI-assisted skills covering the full development lifecycle — from project scaffolding to UI building, input handling, device features, simulator testing, font measurement, and SDK/CLI reference.

## Source

Converted from the [everything-evenhub](https://github.com/even-realities/everything-evenhub) Claude Code plugin (v0.0.1) by Even Realities, licensed under MIT.

## Included Skills

### Tier 1 — One-Click

| Skill | Description |
|---|---|
| **quickstart** | Scaffold a blank G2 app from scratch (Vite + TS + SDK) |
| **template** | Scaffold from curated templates (minimal, asr, image, text-heavy) |
| **build-and-deploy** | Validate app.json → build → pack .ehpk → prepare for submission |

### Tier 2 — Core Development

| Skill | Description |
|---|---|
| **glasses-ui** | Build glasses display UI — text containers, lists, images, page lifecycle |
| **handle-input** | Touchpad gestures, ring input, scroll events, lifecycle event handling |
| **device-features** | Microphone audio, IMU motion data, GPS location, album/camera, device info, local storage |
| **test-with-simulator** | Desktop simulator — launch, configure, screenshot, debug |
| **simulator-automation** | Automate simulator via HTTP API — screenshot, input, console logs |
| **font-measurement** | Pixel-accurate text measurement matching LVGL firmware rendering |
| **background-state** | Background state persistence — analyze code and insert state save/restore |

### Tier 3 — Reference

| Skill | Description |
|---|---|
| **sdk-reference** | Complete SDK API reference — all methods, types, interfaces, enums, event models |
| **cli-reference** | Even Hub CLI command reference — login, init, qr, pack |
| **design-guidelines** | G2 display design constraints and best practices |

## Hardware Quick Reference

| Property | Value |
|---|---|
| Display resolution | 576 × 288 px |
| Colour depth | 4-bit greyscale (16 shades of green) |
| Camera | None |
| Speaker | None |
| Connectivity | Bluetooth 5.2 |
| Input | Touchpad on the frame; optional R1 ring controller |

## Prerequisites

- Node.js 18+
- npm packages: `@evenrealities/even_hub_sdk`, `@evenrealities/evenhub-cli`, `@evenrealities/evenhub-simulator`

## Setup Notes

This plugin provides AI-assisted development skills for G2 glasses apps. Install the required npm packages before using the skills:

```bash
npm install @evenrealities/even_hub_sdk
npm install -D @evenrealities/evenhub-cli @evenrealities/evenhub-simulator
```

## Omitted Files

- `.claude-plugin/` — Claude-specific manifest (preserved as upstream metadata)
- `harness/` — Claude-specific test framework
- The plugin preserves upstream Claude Code metadata via `preserveUpstreamMetadata: true`

## License

MIT — same as the original [everything-evenhub](https://github.com/even-realities/everything-evenhub) repository.
