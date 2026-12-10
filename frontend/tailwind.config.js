/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#18241e',
          soft: '#415048',
          mute: '#6f7d74',
        },
        forest: {
          950: '#081d15',
          900: '#0c2a1f',
          800: '#12382a',
          700: '#1a4b38',
          600: '#266349',
        },
        lime: {
          DEFAULT: '#c9f16d',
          soft: '#e4f9b2',
          deep: '#a5cf45',
        },
        sand: {
          50: '#f8f5ec',
          100: '#f1ecdf',
          200: '#e7e0cf',
          300: '#d8cfb9',
          400: '#bfb49a',
        },
        line: '#e4dfd2',
        amber: {
          DEFAULT: '#d99a3d',
          soft: '#f6e7cd',
        },
        brick: {
          DEFAULT: '#bd5b43',
          soft: '#f5ddd5',
        },
        meadow: {
          DEFAULT: '#3d7a5c',
          soft: '#dcece1',
        },
        haze: {
          DEFAULT: '#7c93a8',
          soft: '#e4ebf0',
        },
        paper: '#fffdf8',
      },
      fontFamily: {
        sans: ['Inter Variable', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Fraunces Variable', 'Fraunces', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(24, 36, 30, 0.04), 0 16px 40px -28px rgba(24, 36, 30, 0.22)',
        float: '0 24px 60px -32px rgba(12, 42, 31, 0.4)',
        lift: '0 2px 4px rgba(24, 36, 30, 0.05), 0 22px 44px -30px rgba(24, 36, 30, 0.28)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        rise: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-600px 0' },
          '100%': { backgroundPosition: '600px 0' },
        },
      },
      animation: {
        rise: 'rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 1.6s linear infinite',
      },
    },
  },
  plugins: [],
}
