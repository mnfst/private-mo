import type { Component } from 'solid-js';

/** Private mode symbol (hat and glasses), the same as the Private Mo app. */
const IncognitoIcon: Component = () => (
  <svg class="incognito-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="m17,13c-1.86,0-3.41,1.28-3.86,3h-2.28c-.45-1.72-2-3-3.86-3-2.21,0-4,1.79-4,4s1.79,4,4,4c1.86,0,3.41-1.28,3.86-3h2.28c.45,1.72,2,3,3.86,3,2.21,0,4-1.79,4-4s-1.79-4-4-4Zm-10,6c-1.1,0-2-.9-2-2s.9-2,2-2,2,.9,2,2-.9,2-2,2Zm10,0c-1.1,0-2-.9-2-2s.9-2,2-2,2,.9,2,2-.9,2-2,2Z" />
    <path d="m21,9h-1v-2c0-2.76-2.24-5-5-5h-6c-2.76,0-5,2.24-5,5v2h-1c-.55,0-1,.45-1,1s.45,1,1,1h18c.55,0,1-.45,1-1s-.45-1-1-1Zm-15,0v-2c0-1.65,1.35-3,3-3h6c1.65,0,3,1.35,3,3v2H6Z" />
  </svg>
);

export default IncognitoIcon;
