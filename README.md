# MineBook

A **Next.js** application that simulates a **Minecraft‑style book** with:

- 3‑D opening animation (front cover) with smooth easing.
- Mirrored back‑cover animation (opening/closing) using `scaleX(-1)`.
- Dual‑page spread layout with page‑by‑page navigation.
- Text entry limited to 14 lines per page, preserving Minecraft‑style font.
- "Sign" button that finalises the book and toggles signed state.
- Fixed scrolling issues and responsive design for small, medium and large book sizes.

## How to run

```bash
npm install
npm run dev   # starts the dev server at http://localhost:3000
```

## Project structure

- `src/components/MinecraftBook.tsx` – core component handling state, animation and rendering.
- `src/app/globals.css` – global styles (font, body layout, scrolling fix).
- `public/assets/` – book assets (`book_cover.png`, `book_back.png`, `book.png`).

## Features

- **3‑D animation**: Uses CSS `transform` with perspective `2500px` and a duration of `800ms` for a natural feel.
- **Back‑cover mirroring**: The back cover is mirrored horizontally as requested.
- **Signing workflow**: Shows "İmzala (Bitir)" at the end of the book and an "İmzayı Kaldır" button after signing.
- **Responsive sizes**: `/sizes` page previews small, medium and large books.

## License

MIT – feel free to use and modify.
