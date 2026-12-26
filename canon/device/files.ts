import type { DeviceFiles } from "../../src/canon/fileTypes";

// Fictional non-PDF file documents seeded into tearleads: two synthesized WAV
// chime memos at root, a family waterfront video clip in Family Photos/Videos,
// deterministic generic text files (GPX bike route at root, cabin CSV in
// Family/Trips/Lake Kestrel, release notes Markdown and brand mark SVG in
// Harborlight Shared), and Maya's Harborlight Studio .env and JSON design
// tokens in Work/Harborlight Studio.
export const files: DeviceFiles = {
  audio: [
    {
      id: "harbor-bell-memo",
      fileName: "Harbor Bell Chime.wav",
      recordedAt: "2026-09-28T09:00:00-07:00",
      durationMs: 3000,
      notesHz: [523.25, 659.25, 783.99, 1046.5],
    },
    {
      id: "cedar-hollow-porch-chime",
      fileName: "Cedar Hollow Porch Chime.wav",
      recordedAt: "2026-09-27T17:45:00-07:00",
      durationMs: 3600,
      notesHz: [392.0, 440.0, 523.25, 587.33, 659.25, 783.99],
    },
  ],
  videos: [
    {
      id: "waterfront-walk-clip",
      fileName: "Waterfront walk with Pepper.mp4",
      recordedAt: "2026-09-26T15:05:00-07:00",
      sourcePhoto: "family-walk",
    },
  ],
  generic: [
    {
      id: "lake-kestrel-loop",
      extension: "gpx",
      fileName: "Lake Kestrel Loop.gpx",
      mimeType: "application/gpx+xml",
      modifiedAt: "2026-09-27T08:30:00-07:00",
      content: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<gpx version="1.1" creator="Continuity" xmlns="http://www.topografix.com/GPX/1/1">',
        "  <metadata>",
        "    <name>Lake Kestrel Gravel Loop</name>",
        "    <desc>12.7 mi gravel loop from Port Alder Waterfront to Lake Kestrel Overlook, Cascadia.</desc>",
        "    <time>2026-09-27T15:30:00Z</time>",
        "  </metadata>",
        '  <wpt lat="47.9214" lon="-122.7412"><name>Port Alder Waterfront Trailhead</name></wpt>',
        '  <wpt lat="47.9582" lon="-122.7960"><name>Cedar Ridge Fire Road</name></wpt>',
        '  <wpt lat="47.9891" lon="-122.8315"><name>Lake Kestrel South Overlook</name></wpt>',
        "  <trk>",
        "    <name>Lake Kestrel Loop</name>",
        "    <trkseg>",
        '      <trkpt lat="47.9214" lon="-122.7412"><ele>8</ele></trkpt>',
        '      <trkpt lat="47.9420" lon="-122.7685"><ele>112</ele></trkpt>',
        '      <trkpt lat="47.9582" lon="-122.7960"><ele>245</ele></trkpt>',
        '      <trkpt lat="47.9891" lon="-122.8315"><ele>318</ele></trkpt>',
        '      <trkpt lat="47.9648" lon="-122.7790"><ele>164</ele></trkpt>',
        '      <trkpt lat="47.9214" lon="-122.7412"><ele>8</ele></trkpt>',
        "    </trkseg>",
        "  </trk>",
        "</gpx>",
        "",
      ].join("\n"),
    },
    {
      id: "lake-kestrel-cabin-checklist",
      extension: "csv",
      fileName: "Lake Kestrel Cabin Checklist.csv",
      mimeType: "text/csv",
      modifiedAt: "2026-09-28T17:15:00-07:00",
      content: [
        "Item,Category,Owner,Packed",
        "Rain shells,Clothing,Maya,Yes",
        "Hiking boots,Clothing,Daniel,Yes",
        "Gravel helmets and lights,Bikes,Maya,No",
        "Harbor Roasters coffee beans,Food,Maya,No",
        "Cast iron skillet,Kitchen,Daniel,Yes",
        "Pepper food and travel bowl,Pet,Hana,Yes",
        "First aid kit,Safety,Daniel,Yes",
        "",
      ].join("\n"),
    },
    {
      id: "harborlight-release-notes",
      extension: "md",
      fileName: "Harborlight Release Notes.md",
      mimeType: "text/markdown",
      modifiedAt: "2026-09-30T16:40:00-07:00",
      content: [
        "# Harborlight Onboarding Refresh — Release Notes",
        "",
        "## Highlights",
        "",
        "- Streamlined first-run Explorer and Calendar empty states.",
        "- Added offline sync badges with clearer reconnection guidance.",
        "- Standardized spacing and surface tokens across desktop and mobile.",
        "",
        "## Reviewers",
        "",
        "- Design lead: Maya Reyes",
        "- Director sign-off: Priya Natarajan",
        "",
      ].join("\n"),
    },
    {
      id: "harborlight-brand-mark",
      extension: "svg",
      fileName: "harborlight-brand-mark.svg",
      mimeType: "image/svg+xml",
      modifiedAt: "2026-09-29T11:20:00-07:00",
      content: [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120">',
        '  <rect width="120" height="120" rx="22" fill="#2f6b63"/>',
        '  <path d="M60 22 L84 96 H36 Z" fill="#f5f5f3" opacity="0.92"/>',
        '  <circle cx="60" cy="48" r="10" fill="#e9c46a"/>',
        '  <rect x="24" y="96" width="72" height="6" rx="3" fill="#cfe3df"/>',
        "</svg>",
        "",
      ].join("\n"),
    },
  ],
  env: [
    {
      id: "harborlight-env",
      fileName: ".env.local",
      variables: [
        {
          key: "HARBORLIGHT_API_URL",
          value: "https://api.staging.harborlight.example",
        },
        {
          key: "DESIGN_TOKENS_CDN",
          value: "https://cdn.harborlight.example/tokens/v4",
        },
        { key: "ASSET_BUCKET", value: "harborlight-onboarding-preview" },
        { key: "FEATURE_OFFLINE_SYNC", value: "true" },
        {
          key: "ANALYTICS_WRITE_KEY",
          value: "example_write_key_harborlight_001",
        },
        {
          key: "PREVIEW_SIGNING_SECRET",
          value: "example_preview_signing_secret_001",
        },
      ],
    },
  ],
  json: [
    {
      id: "harborlight-design-tokens",
      fileName: "harborlight-design-tokens.json",
      data: {
        name: "Harborlight Onboarding Refresh",
        version: "2.4.0",
        owner: "Maya Reyes",
        theme: {
          surface: {
            canvas: "#f5f5f3",
            card: "#ffffff",
            elevated: "#ecebe7",
          },
          ink: {
            primary: "#1e2421",
            muted: "#5b645f",
          },
          accent: {
            harbor: "#2f6b63",
            alder: "#3d5a80",
            cedar: "#9a4c32",
          },
        },
        spacing: {
          xs: "4px",
          sm: "8px",
          md: "16px",
          lg: "24px",
          xl: "32px",
        },
        radius: {
          control: "8px",
          card: "14px",
        },
      },
    },
    {
      id: "harborlight-component-matrix",
      fileName: "component-matrix.json",
      data: {
        package: "@harborlight/ui",
        quarter: "2026-Q4",
        maintainer: "Priya Natarajan",
        components: [
          { name: "EmptyState", status: "ready", a11y: "AA" },
          { name: "SyncBadge", status: "review", a11y: "AA" },
          { name: "CalendarGrid", status: "ready", a11y: "AA" },
        ],
      },
    },
  ],
};
