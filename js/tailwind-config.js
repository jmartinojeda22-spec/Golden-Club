tailwind.config = {
    theme: {
        extend: {
            colors: {
                gold: {
                    light: '#F5E6BE',
                    DEFAULT: '#D4AF37',
                    metallic: '#C5A028',
                    dark: '#9A7718',
                    brass: '#805F12'
                },
                obsidian: '#0D0705',
                pureblack: '#080403',
                alabaster: '#F8F9FA',
                cardbg: '#FFFFFF'
            },
            fontFamily: {
                heading: ['Montserrat', 'sans-serif'],
                body: ['Roboto', 'sans-serif'],
                luxury: ['Cinzel', 'serif']
            },
            boxShadow: {
                'luxury': '0 10px 30px -10px rgba(13, 7, 5, 0.08), 0 4px 15px -3px rgba(212, 175, 55, 0.15)',
                'luxury-hover': '0 20px 40px -12px rgba(13, 7, 5, 0.14), 0 10px 25px -4px rgba(212, 175, 55, 0.3)',
                'gold-glow': '0 0 30px rgba(212, 175, 55, 0.35)',
                'seal': '0 8px 24px -4px rgba(0, 0, 0, 0.5), inset 0 1px 3px rgba(255, 235, 170, 0.5)'
            }
        }
    }
};
