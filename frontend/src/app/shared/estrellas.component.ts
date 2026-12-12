import { Component, inject, model } from '@angular/core';
import { TranslationService } from '../core/i18n/translation.service';

/** Selector de 1 a 5 estrellas (radio group accesible). */
@Component({
  selector: 'app-estrellas',
  template: `
    <div role="radiogroup" class="flex gap-1" [attr.aria-label]="etiqueta">
      @for (n of [1, 2, 3, 4, 5]; track n) {
        <button type="button" role="radio" [attr.aria-checked]="valor() === n"
          [attr.aria-label]="i18n.t('valoracion.estrella', { n })"
          (click)="valor.set(n)"
          class="grid size-12 place-items-center rounded-full transition-transform active:scale-90">
          <svg viewBox="0 0 24 24" class="size-9" aria-hidden="true"
            [class.text-mostaza]="n <= valor()" [class.text-white/25]="n > valor()">
            <path fill="currentColor" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/>
          </svg>
        </button>
      }
    </div>
  `
})
export class EstrellasComponent {
  protected readonly i18n = inject(TranslationService);
  readonly valor = model(0);
  etiqueta = '';
}
