/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{ts,tsx}'],
    theme: {
        extend: {
            fontFamily: {
                cairo: ['Cairo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
                amiri: ['Amiri', 'serif'],
            },
            colors: {
                ink: '#F6F1E6',
                muted: '#C8D4CF',
                gold: '#D4AF37',
                'gold-soft': '#F3D77D',
                panel: '#0A1815',
                night: '#07110F',
            },
        },
    },
    plugins: [],
};
