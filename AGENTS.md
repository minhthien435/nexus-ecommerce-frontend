# Workspace Context & Guidelines

## Stitch Integration
This repository is bound to the Google Stitch project:
- **Project Name:** Nexus
- **Project ID:** `projects/13582879843496180688`
- **Stitch URL:** https://stitch.withgoogle.com/projects/13582879843496180688
- **Metadata Path:** [`.stitch/metadata.json`](file:///d:/Information%20Technology%20FPT/Nexus%20Typescript/.stitch/metadata.json)
- **Design Tokens & System:** [`DESIGN.md`](file:///d:/Information%20Technology%20FPT/Nexus%20Typescript/DESIGN.md)

### Design & Architecture Rules
- Always refer to [`DESIGN.md`](file:///d:/Information%20Technology%20FPT/Nexus%20Typescript/DESIGN.md) for color palettes, typography, spacing, and UI components.
- Brand Color: `#F26A21` (Header, Brand Fill)
- Action Orange: `#C2410C` (Primary CTA buttons, Place Bid)
- Price / Discount Red: `#DC2626`
- Auction Amber: `#F59E0B`
- Radii: 4px (`rounded`)
- Typography: Inter with tabular numbers for currency (`₫`) and auction clocks.
- When generating or updating React components for this project, always align with the Stitch screen instances cataloged in [`.stitch/metadata.json`](file:///d:/Information%20Technology%20FPT/Nexus%20Typescript/.stitch/metadata.json). Stitch MCP tools can be invoked directly to inspect or refresh screens without asking the user for links.
