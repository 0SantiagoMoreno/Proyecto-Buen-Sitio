// Regenerar CSS estático: npx tailwindcss@3.4.17 -c src/config/tailwind.config.js -i src/styles/tailwind.input.css -o src/styles/tailwind.min.css --minify
module.exports = {
  content: ['./index.html', './src/**/*.js', './marketplace/**/*.js'],
  theme: {
    extend: {
      colors: {
        obsidian: '#000000',
        warmblack: '#131209',
        charcoal: '#181818',
        graphite: '#1F1F1F',
        slatearch: '#272727',
        stonegray: '#313131',
        navy: '#102A39',
        petrol: '#205774',
        accent: '#F4771B',
        sand: '#C6B292',
      },
      fontFamily: {
        sans: ['"Manrope"', 'sans-serif'],
        mono: ['"Geist Mono"', 'monospace'],
      },
      transitionTimingFunction: {
        fluid: 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
    },
  },
  plugins: [],
};
