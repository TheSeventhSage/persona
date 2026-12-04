/* PERSONA logo SVG — returns an HTML string */
export function logoHTML(size = 72) {
  return `<svg class="logo-svg" width="${size}" height="${Math.round(size * 250/150)}"
    viewBox="0 0 150 250" xmlns="http://www.w3.org/2000/svg">
    <path fill="#1d35e0" fill-rule="evenodd"
      d="M0 250V75A75 75 0 0 1 150 75V150A16 16 0 0 1 134 166H33V250Z
         M33 133V75A42 42 0 0 1 117 75V133Z"/>
    <circle cx="75" cy="77" r="13.5" fill="#fff"/>
  </svg>`;
}
