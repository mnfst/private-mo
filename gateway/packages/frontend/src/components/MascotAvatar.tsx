import type { Component } from 'solid-js';

/** Mo, the Private Mo mascot. Size it with the parent box. */
const MascotAvatar: Component = () => (
  <img src="/images/mo-head.png" alt="Mo" class="mascot-avatar" draggable={false} />
);

export default MascotAvatar;
