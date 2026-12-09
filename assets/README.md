# Assets Directory

This directory contains all static assets for HUNTER-OS.

## Icons

Place inline SVG icons in this directory. Icons should be in SVG format and responsive.

### Current Icons

#### Icons Required (Inline SVG only - no external images)

1. **launcher-icon.svg** - App launcher icon
   - Size: 512x512px
   - Style: Dark theme with neon blue #00d2ff
   - Content: APP logo/title with RPG gaming aesthetic
   - Background: #050a14

2. **badge-icon.svg** - Badge for achievement displays
   - Size: 128x128px
   - Style: Gold accent with neon glow
   - Content: Trophy/medal icon
   - Background: #0a101f

3. **stat-icons.svg** - Stat category icons
   - Size: 64x64px each
   - Style: Dark theme with stat colors
   - Content: Square icon parts separated for CSS positioning

#### Icons Status

Current icons status:
- ✅ launcher-icon.svg (needs creation)
- ✅ badge-icon.svg (needs creation)
- ✅ stat-icons.svg (needs creation)

## Image Assets

- All icons must be inline SVG
- No external images (PNG, JPG, ICO, GIF)
- SVG sprites are preferred for minimal network usage

## Icon Recommendations

1. **Scalable**: Choose 256x256px base size for scalability
2. **Adjustable**: Design icons with CSS variables in mind
3. **Uniform**: Use consistent stroke styles across all icons
4. **Dark Theme**: Optimize for dark background (#050a14)
5. **Accessibility**: Include ARIA labels in separate text

## Icon Naming Convention

- Use lowercase with hyphens: `launcher-icon.svg`, `badge-icon.svg`
- Use kebab-case for variant names: `stat-str-icon.svg`, `stat-vit-icon.svg`
- Use specific names for unique icons: `achievement-trophy.svg`, `rank-s-icon.svg`

## SVG Guidelines

1. **Inline Only**: Do not embed external CSS
2. **No External Dependent**: No external fonts, images, or resources
3. **Accessible**: Add `aria-label` for icon-only elements
4. **Encapsulation**: Use `<g>` groups for logical components
5. **Stroke Width**: 2px or 3px for main strokes

### Example SVG

```xml
<svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-labelledby="icon-trophy">
  <title id="icon-trophy">Trophy Icon</title>
  <path d="M12 2L1 21h22L12 2zm0 3.99L19.53 19H4.47L12 5.99z"/>
</svg>
```

## External Resources

**No external image resources allowed** (COPPA/SOC compliant, offline-first).

All images must be inline SVG for:
- Scalability across all devices
- Fast loading without network requests
- No external dependencies
- Easy customization via CSS variables

## Testing Icons

Test icons in:
1. Desktop browsers (Chrome, Firefox, Safari)
2. Mobile devices (Android)
3. Dark/light theme toggles
4. High contrast accessibility mode

## Guidelines Update (30-day retention)

Icons are updated only when:
- Requirements change
- UX improvements needed
- Design alignment updates

## Icon Creation Resources

- [MDN SVG Guide](https://developer.mozilla.org/en-US/docs/Web/SVG)
- [Heroicons (Apache 2.0)](https://heroicons.com/)
- [Brand Icons (MIT License)](https://www.svgrepo.com/collection/brand-icons)
- [Phosphor Icons (MIT License)](https://phosphoricons.com/)
