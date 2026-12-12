import { Component, input } from '@angular/core';

/** "Angie Coffee" con el brillo del letrero de neón del local. */
@Component({
  selector: 'app-marca',
  host: { class: 'inline-block' },
  template: `
    <span class="neon block pb-[0.3em] leading-none whitespace-nowrap motion-safe:animate-encender" [style.font-size]="tamano()">Angie Coffee</span>
    @if (lema()) {
      <span class="-mt-[0.1em] block text-sm font-medium tracking-wide text-tiza">Cafetería y fast food</span>
    }
  `
})
export class MarcaComponent {
  readonly tamano = input('2.75rem');
  readonly lema = input(true);
}
