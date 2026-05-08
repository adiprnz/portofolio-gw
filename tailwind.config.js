/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'soft-white': '#f1f1f1',
        'deep-dark': '#1c1d20',
      },
      // Kita tambahkan sedikit spacing kustom jika perlu
    },
  },
  plugins: [],
}