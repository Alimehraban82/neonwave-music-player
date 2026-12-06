/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#09090b',
        obsidian: '#121218',
        neon: {
          cyan: '#00f5d4',
          purple: '#9b5de5',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Vazirmatn', 'system-ui', 'sans-serif'],
        fa: ['Vazirmatn', 'Inter', 'system-ui', 'sans-serif'],
        en: ['Inter', 'Vazirmatn', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'neon-cyan': '0 0 20px rgba(0, 245, 212, 0.25)',
        'neon-purple': '0 0 20px rgba(155, 93, 229, 0.28)',
      },
    },
  },
  plugins: [],
};
