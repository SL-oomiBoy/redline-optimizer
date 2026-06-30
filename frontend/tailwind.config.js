/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        darkBg: '#090a10',
        darkCard: 'rgba(18, 20, 38, 0.55)',
        accentCyan: '#00f2fe',
        accentViolet: '#7f5af0',
      },
      boxShadow: {
        glow: '0 0 20px rgba(0, 242, 254, 0.12)',
        glowHover: '0 0 35px rgba(0, 242, 254, 0.28)',
      }
    },
  },
  plugins: [],
}
