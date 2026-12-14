/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        carbon: '#121417',
        tarjeta: '#1A1D23',
        borde: '#2A2E37',
        hueso: '#F3F4F6',
        brasa: '#F97316',
        esmeralda: '#10B981',
        coral: '#EF4444',
      },
    },
  },
  plugins: [],
};
