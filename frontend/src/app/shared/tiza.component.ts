import { Component } from '@angular/core';

/** Dibujos de tiza como los de la pared del local (decorativos). */
@Component({
  selector: 'app-tiza',
  host: { 'aria-hidden': 'true', class: 'pointer-events-none absolute inset-0 overflow-hidden select-none' },
  styles: `
    svg { position: absolute; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  `,
  template: `
    <!-- taza humeante -->
    <svg viewBox="0 0 64 64" class="top-3 right-[38%] size-16 -rotate-6 opacity-60 max-sm:hidden">
      <path d="M12 28h32v8a14 14 0 0 1-14 14h-4a14 14 0 0 1-14-14z" />
      <path d="M44 31h4a6 6 0 0 1 0 12h-5" />
      <path d="M8 55h42" />
      <path d="M22 22c-3-4 3-6 0-10M30 22c-3-4 3-6 0-10M38 22c-3-4 3-6 0-10" />
    </svg>
    <!-- tajada de torta -->
    <svg viewBox="0 0 64 64" class="right-4 bottom-2 size-20 rotate-6 opacity-50 lg:right-[24%]">
      <path d="M8 44 56 30v18L8 58z" />
      <path d="M8 44v14M8 51l48-14" />
      <path d="M8 44c10-8 30-14 48-14" />
      <circle cx="44" cy="26" r="3.5" />
    </svg>
    <!-- hamburguesa -->
    <svg viewBox="0 0 64 64" class="bottom-3 left-[56%] size-16 rotate-6 opacity-45 lg:right-[6%] lg:left-auto">
      <path d="M10 30c0-12 10-18 22-18s22 6 22 18z" />
      <path d="M22 20h.01M32 17h.01M42 20h.01" />
      <path d="M8 36c4-3 8 3 12 0s8 3 12 0 8 3 12 0 8 3 12 0" />
      <path d="M10 42h44" />
      <path d="M10 46h44v2a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" />
    </svg>
    <!-- granos de café -->
    <svg viewBox="0 0 64 64" class="bottom-4 left-[42%] size-10 -rotate-12 opacity-40 max-sm:hidden">
      <path d="M20 14c10-4 22 6 18 18s-18 16-24 6S10 18 20 14z" />
      <path d="M17 34c6-4 9-12 15-18" />
      <path d="M46 40c6-2 12 3 10 9s-10 8-13 3 0-10 3-12z" />
    </svg>
    <!-- frappé -->
    <svg viewBox="0 0 64 64" class="top-2 right-[62%] size-14 -rotate-3 opacity-40 max-lg:hidden">
      <path d="M18 22h28l-4 34H22z" />
      <path d="M16 22c0-6 6-10 16-10s16 4 16 10" />
      <path d="M38 3l-5 20" />
      <path d="M21 32h22" />
    </svg>
  `
})
export class TizaComponent {}
