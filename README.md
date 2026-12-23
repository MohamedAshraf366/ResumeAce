# ResumeAce

AI-assisted resume builder that turns a rough job history into ATS-optimized resumes with one-click PDF export.

**Live demo:** https://resume-ace-neon.vercel.app

## Features

- Guided resume editor with live preview
- AI-assisted content improvement for summaries and experience bullets
- ATS-friendly templates and one-click PDF export
- Authentication and saved resumes backed by Supabase

## Tech Stack

- React + TypeScript (TanStack Start / TanStack Router)
- Tailwind CSS + shadcn/ui (Radix UI)
- Supabase (auth + database)
- Google Generative AI

## Getting Started

```bash
npm install
cp .env.example .env   # fill in your own keys
npm run dev
```

Required environment variables (see `.env.example`):

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `GOOGLE_GENERATIVE_AI_API_KEY` (server-side only)

## Scripts

- `npm run dev` — start the dev server
- `npm run build` — production build
- `npm run lint` — run ESLint
- `npm run format` — format with Prettier

Built by [Mohamed Ashraf](https://github.com/MohamedAshraf366).
