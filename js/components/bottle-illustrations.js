/**
 * Componente visual de imágenes e ilustraciones SVG de estudio de los frascos.
 * Prioridad de imagen: foto personalizada subida > customPhoto > image del catálogo > mapa por defecto > SVG de estudio.
 */
function renderProductVisual(perfume) {
    const imageSrc =
        (typeof getSessionPhotoPreview === 'function' ? getSessionPhotoPreview(perfume.id) : null) ||
        getCustomPhoto(perfume.id) ||
        perfume.customPhoto ||
        perfume.image ||
        getDefaultPerfumeImage(perfume.id);

    if (imageSrc) {
        return `<img src="${imageSrc}" alt="${perfume.name}" class="w-full h-full object-contain rounded-xl"/>`;
    }

    const type = perfume.bottleType;

    if (type === 'mandarin-sky') {
        return `
            <svg viewBox="0 0 220 210" class="w-full h-full drop-shadow-md" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <linearGradient id="msOrangeBox" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#FF9A2E"/>
                        <stop offset="55%" stop-color="#FA8116"/>
                        <stop offset="100%" stop-color="#E06904"/>
                    </linearGradient>
                    <linearGradient id="msOrangeCap" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stop-color="#FF6B00"/>
                        <stop offset="45%" stop-color="#FF881B"/>
                        <stop offset="100%" stop-color="#E05500"/>
                    </linearGradient>
                    <linearGradient id="msTurquoiseBody" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stop-color="#0597C8"/>
                        <stop offset="35%" stop-color="#19B5E8"/>
                        <stop offset="75%" stop-color="#0A9FD1"/>
                        <stop offset="100%" stop-color="#047BA3"/>
                    </linearGradient>
                </defs>

                <g transform="translate(12, 22)">
                    <rect x="0" y="0" width="108" height="162" rx="2" fill="url(#msOrangeBox)" stroke="#D96B08" stroke-width="0.8"/>
                    <text x="54" y="18" fill="#181818" font-family="'Montserrat', sans-serif" font-weight="600" font-size="6.8" letter-spacing="0.8" text-anchor="middle">EAU DE PARFUM</text>
                    <text x="54" y="27" fill="#181818" font-family="'Montserrat', sans-serif" font-weight="500" font-size="5.6" letter-spacing="0.6" text-anchor="middle">SPRAY/VAPORISATEUR</text>
                    <text x="54" y="74" fill="#141414" font-family="'Montserrat', sans-serif" font-weight="600" font-size="10.5" letter-spacing="5" text-anchor="middle">ODYSSEY</text>
                    <text x="52" y="96" fill="#141414" font-family="'Georgia', cursive, serif" font-style="italic" font-weight="800" font-size="19" text-anchor="middle">Mandarin</text>
                    <text x="54" y="150" fill="#181818" font-family="'Montserrat', sans-serif" font-weight="500" font-size="6.5" letter-spacing="0.8" text-anchor="middle">LIMITED EDITION</text>
                </g>

                <g transform="translate(96, 44)">
                    <path d="M 80 8 L 99 8 Q 105 8 105 14 L 105 37 Q 105 43 99 43 L 80 43" fill="none" stroke="url(#msOrangeCap)" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
                    <rect x="22" y="4" width="60" height="30" rx="4" fill="url(#msOrangeCap)"/>
                    <rect x="26" y="33" width="52" height="5" fill="#D94E00"/>
                    <path d="M 18 44 Q 18 37 26 37 L 78 37 Q 86 37 86 44 L 86 49 L 18 49 Z" fill="url(#msOrangeCap)"/>
                    <rect x="8" y="48" width="88" height="94" rx="6" fill="url(#msTurquoiseBody)"/>
                    <line x1="11" y1="52" x2="93" y2="52" stroke="#034861" stroke-width="1.1" stroke-dasharray="2.5,1.8"/>
                    <line x1="8" y1="68" x2="96" y2="68" stroke="#046E94" stroke-width="1"/>
                    <rect x="47" y="57" width="10" height="19" rx="1" fill="#1EC0F5" stroke="#047BA3" stroke-width="0.8"/>
                    <text x="52" y="89" fill="#035A7A" font-family="'Montserrat', sans-serif" font-weight="600" font-size="6.5" letter-spacing="3.2" text-anchor="middle">ODYSSEY</text>
                    <text x="52" y="102" fill="#035A7A" font-family="'Georgia', cursive, serif" font-style="italic" font-weight="700" font-size="11" text-anchor="middle">Mandarin</text>
                    <text x="52" y="112" fill="#035A7A" font-family="'Montserrat', sans-serif" font-weight="600" font-size="5" letter-spacing="0.7" text-anchor="middle">EAU DE PARFUM</text>
                    <text x="52" y="131" fill="#035A7A" font-family="'Montserrat', sans-serif" font-weight="600" font-size="5.3" letter-spacing="0.7" text-anchor="middle">LIMITED EDITION</text>
                    <line x1="11" y1="138" x2="93" y2="138" stroke="#034861" stroke-width="1.1" stroke-dasharray="2.5,1.8"/>
                </g>
            </svg>
        `;
    }

    if (type === 'afnan-9pm-night-out' || type === 'afnan-9pm') {
        return `
            <svg viewBox="0 0 220 210" class="w-full h-full drop-shadow-md" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <linearGradient id="noBoxFront" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#222222"/>
                        <stop offset="50%" stop-color="#171717"/>
                        <stop offset="100%" stop-color="#0F0F0F"/>
                    </linearGradient>
                    <linearGradient id="noSilverIce" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#D6D6D6"/>
                        <stop offset="30%" stop-color="#7A7A7A"/>
                        <stop offset="65%" stop-color="#B8B8B8"/>
                        <stop offset="100%" stop-color="#4A4A4A"/>
                    </linearGradient>
                    <radialGradient id="noSphereCap" cx="42%" cy="38%" r="55%">
                        <stop offset="0%" stop-color="#6B6867"/>
                        <stop offset="55%" stop-color="#333130"/>
                        <stop offset="100%" stop-color="#141313"/>
                    </radialGradient>
                </defs>

                <g transform="translate(14, 10)">
                    <polygon points="0,8 18,0 18,176 0,184" fill="#3A3A3A"/>
                    <rect x="18" y="0" width="96" height="184" fill="url(#noBoxFront)" stroke="#2C2C2C" stroke-width="0.7"/>
                    <g transform="translate(52, 42)">
                        <path d="M 8 10 Q 8 0 17 0 Q 26 0 26 10 L 26 48 Q 26 58 17 58 Q 8 58 8 48 L 13 48 Q 13 53 17 53 Q 21 53 21 48 L 21 31 Q 19 33 15 33 Q 8 33 8 24 Z M 13 10 L 13 23 Q 13 28 17 28 Q 21 28 21 23 L 21 10 Q 21 5 17 5 Q 13 5 13 10 Z" fill="#D5CFC2"/>
                        <text x="7" y="44" fill="#D5CFC2" font-family="'Times New Roman', serif" font-weight="700" font-size="11.5" letter-spacing="-0.5">pm</text>
                        <text x="17" y="69" fill="#B5AFA4" font-family="'Times New Roman', serif" font-weight="600" font-size="7.5" text-anchor="middle">Night Out</text>
                    </g>
                    <rect x="46" y="138" width="42" height="24" rx="1" fill="#232323" stroke="#383838" stroke-width="0.6"/>
                    <text x="67" y="146" fill="#CCCCCC" font-family="'Cinzel', serif" font-weight="600" font-size="5.5" letter-spacing="0.8" text-anchor="middle">AFNAN</text>
                    <text x="67" y="152" fill="#AAAAAA" font-family="'Montserrat', sans-serif" font-size="3.6" text-anchor="middle">extrait de parfum</text>
                    <text x="67" y="159" fill="#BBBBBB" font-family="'Montserrat', sans-serif" font-size="4.4" text-anchor="middle">e 100ml. 3.4Fl.oz</text>
                </g>

                <g transform="translate(115, 38)">
                    <circle cx="46" cy="21" r="19" fill="url(#noSphereCap)" stroke="#232323" stroke-width="0.8"/>
                    <rect x="34" y="38" width="24" height="5" fill="#CCCCCC" stroke="#444444" stroke-width="0.6"/>
                    <rect x="39" y="38" width="14" height="5" fill="#2A2A2A"/>
                    <rect x="8" y="43" width="76" height="114" rx="10" fill="url(#noSilverIce)" stroke="#8F8F8F" stroke-width="1"/>
                    <rect x="13" y="48" width="66" height="104" rx="7" fill="#181818" stroke="#555555" stroke-width="0.9"/>
                    <circle cx="22" cy="58" r="1" fill="#777777" opacity="0.5"/>
                    <circle cx="68" cy="64" r="1.2" fill="#888888" opacity="0.4"/>
                    <circle cx="20" cy="135" r="1" fill="#888888" opacity="0.5"/>
                    <circle cx="70" cy="128" r="1.1" fill="#777777" opacity="0.5"/>
                    <g transform="translate(30, 58)">
                        <path d="M 7 10 Q 7 0 17 0 Q 27 0 27 10 L 27 48 Q 27 58 17 58 Q 7 58 7 48 L 12 48 Q 12 53 17 53 Q 22 53 22 48 L 22 31 Q 19 33 15 33 Q 7 33 7 24 Z M 12 10 L 12 23 Q 12 28 17 28 Q 22 28 22 23 L 22 10 Q 22 5 17 5 Q 12 5 12 10 Z" fill="#DDD7CB"/>
                        <text x="6" y="44" fill="#DDD7CB" font-family="'Times New Roman', serif" font-weight="700" font-size="12" letter-spacing="-0.5">pm</text>
                        <text x="17" y="69" fill="#E8E4DC" font-family="'Times New Roman', serif" font-weight="600" font-size="7.8" text-anchor="middle">Night Out</text>
                    </g>
                    <text x="46" y="138" fill="#E0E0E0" font-family="'Cinzel', serif" font-weight="600" font-size="5.5" letter-spacing="0.8" text-anchor="middle">AFNAN</text>
                    <text x="46" y="143.5" fill="#CCCCCC" font-family="'Montserrat', sans-serif" font-size="3.5" text-anchor="middle">extrait de parfum</text>
                    <text x="46" y="149" fill="#CCCCCC" font-family="'Montserrat', sans-serif" font-size="4.2" text-anchor="middle">e 100ml. 3.4Fl.oz</text>
                </g>
            </svg>
        `;
    }

    // Ilustración por defecto (Lattafa Yara Pink)
    return `
        <svg viewBox="0 0 220 210" class="w-full h-full drop-shadow-md" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <linearGradient id="ypBoxPink" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#EACCD2"/>
                    <stop offset="50%" stop-color="#DFBCC4"/>
                    <stop offset="100%" stop-color="#D4AEBA"/>
                </linearGradient>
                <linearGradient id="ypBottlePink" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#CFA3AE"/>
                    <stop offset="40%" stop-color="#E5C1CA"/>
                    <stop offset="75%" stop-color="#D5ABB6"/>
                    <stop offset="100%" stop-color="#BA8E99"/>
                </linearGradient>
                <linearGradient id="ypSilverChrome" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#F7F7F7"/>
                    <stop offset="30%" stop-color="#B8B8B8"/>
                    <stop offset="50%" stop-color="#4A4A4A"/>
                    <stop offset="75%" stop-color="#E2E2E2"/>
                    <stop offset="100%" stop-color="#8C8C8C"/>
                </linearGradient>
            </defs>

            <g transform="translate(12, 12)">
                <rect x="0" y="0" width="102" height="178" rx="2" fill="url(#ypBoxPink)" stroke="#C9A3AE" stroke-width="0.8"/>
                <path d="M 8 18 Q 26 8 34 28 Q 16 32 8 18 Z" fill="#F7ECEF" opacity="0.55"/>
                <path d="M 88 22 Q 72 12 68 34 Q 84 36 88 22 Z" fill="#F7ECEF" opacity="0.55"/>
                <path d="M 12 68 Q 28 56 26 82 Q 10 80 12 68 Z" fill="#F7ECEF" opacity="0.55"/>
                <path d="M 90 74 Q 74 62 76 88 Q 92 86 90 74 Z" fill="#F7ECEF" opacity="0.55"/>
                <rect x="1" y="132" width="100" height="45" fill="#EBE6E8"/>
                <line x1="6" y1="158" x2="96" y2="158" stroke="#999999" stroke-width="0.9"/>
                <path d="M 38 56 L 40 94 Q 41 102 35 100 M 55 56 L 57 90 M 42 98 Q 52 86 62 96" fill="none" stroke="#4A4A4A" stroke-width="3" stroke-linecap="round"/>
                <circle cx="59" cy="99" r="1.6" fill="#4A4A4A"/>
                <circle cx="63" cy="97" r="1.6" fill="#4A4A4A"/>
                <text x="51" y="114" fill="#181818" font-family="'Times New Roman', serif" font-weight="700" font-size="9.5" letter-spacing="2" text-anchor="middle">YARA</text>
                <circle cx="51" cy="138" r="19" fill="#E6E4E5" stroke="#999999" stroke-width="0.9"/>
                <circle cx="51" cy="138" r="12" fill="none" stroke="#888888" stroke-width="0.6" stroke-dasharray="2,1"/>
                <circle cx="51" cy="138" r="6" fill="#B5B5B5"/>
                <text x="51" y="171" fill="#777777" font-family="'Montserrat', sans-serif" font-weight="500" font-size="7.5" letter-spacing="0.8" text-anchor="middle">Lattafa</text>
            </g>

            <g transform="translate(124, 30)">
                <rect x="10" y="0" width="64" height="3.5" rx="1" fill="url(#ypSilverChrome)"/>
                <rect x="9" y="3.5" width="66" height="32" rx="1.5" fill="url(#ypBottlePink)"/>
                <rect x="14" y="35.5" width="56" height="5" fill="url(#ypSilverChrome)"/>
                <rect x="9" y="40.5" width="66" height="4.5" fill="url(#ypSilverChrome)"/>
                <path d="M 9 45 L 75 45 L 72 154 Q 71 160 64 160 L 20 160 Q 13 160 12 154 Z" fill="url(#ypBottlePink)"/>
                <path d="M 35 58 L 36 78 M 46 58 L 47 76 M 36 80 Q 43 72 50 79" fill="none" stroke="#4F4F4F" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M 6 72 Q 42 86 78 98 L 78 110 Q 42 96 6 84 Z" fill="url(#ypSilverChrome)" stroke="#777777" stroke-width="0.6"/>
                <path d="M 78 72 Q 42 86 6 98 L 6 110 Q 42 96 78 84 Z" fill="url(#ypSilverChrome)" stroke="#777777" stroke-width="0.6"/>
                <circle cx="42" cy="91" r="13.5" fill="url(#ypSilverChrome)" stroke="#555555" stroke-width="0.8"/>
                <circle cx="42" cy="91" r="10.5" fill="#D5ABB6" stroke="#666666" stroke-width="0.6"/>
                <circle cx="42" cy="91" r="5.5" fill="#8C8C8C"/>
                <text x="42" y="125" fill="#666666" font-family="'Times New Roman', serif" font-weight="700" font-size="7.5" letter-spacing="1.5" text-anchor="middle">YARA</text>
                <text x="42" y="142" fill="#777777" font-family="'Montserrat', sans-serif" font-weight="600" font-size="6.2" letter-spacing="0.6" text-anchor="middle">Lattafa</text>
            </g>
        </svg>
    `;
}
