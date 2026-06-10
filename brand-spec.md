# LignumTech Brand Specification

## Design System Tokens (OKLch)
```css
:root {
  --bg:      oklch(98.8% 0.003 95);  /* #fcfcf9 - Light paper cream background */
  --surface: oklch(100% 0 0);        /* #ffffff - Pure white card surface */
  --fg:      oklch(20% 0.012 142);   /* #1c261e - Dark green-charcoal forest ink */
  --muted:   oklch(48% 0.008 142);   /* #5e6660 - Muted pine-tinted body text */
  --border:  oklch(91.5% 0.004 142); /* #e0e6e2 - Light forest border hairline */
  --accent:  oklch(28.4% 0.046 142); /* #244028 - Lignum Tech Signature Forest Green */
  --wood:    oklch(71.9% 0.145 74.3);/* #df9c2c - Warm European Pine/Oak Gold */
}
```

## Typography Stacks
- **Display (Headings):** `'Outfit', 'Söhne', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;`
- **Body:** `'Outfit', -apple-system, BlinkMacSystemFont, system-ui, sans-serif;`
- **Mono (Metrics/Code):** `'JetBrains Mono', 'IBM Plex Mono', monospace;`

## Layout Posture Cues
1. **Clean Rounded Corners (Radii):** Comfortable yet industrial 12px for standard cards, 8px for inner elements, 24px for pills and tags.
2. **Hairline Outlines:** Minimalist borders with a subtle green-gray tint (`--border`). No heavy shadows; soft depth via high-contrast layout.
3. **Timber & Technology Blend:** Soft wood accents (`--wood`) used as the structural material representation, contrasting against high-tech signature green (`--accent`).
4. **Information Spacing:** Generous padding (1.5rem to 2rem) for reading ease, highlighting crucial predimensioning results over dense raw numbers.
