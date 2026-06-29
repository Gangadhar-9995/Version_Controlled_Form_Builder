/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#17201b',
        moss: '#245c45',
        leaf: '#3c8b67',
        cream: '#f4f1e8',
        sand: '#e7dfcf',
        amber: '#e6a34a',
      },
      boxShadow: {
        soft: '0 18px 50px rgba(24, 43, 34, 0.10)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
        display: ['Georgia', 'Cambria', 'serif'],
      },
    },
  },
  plugins: [],
};
