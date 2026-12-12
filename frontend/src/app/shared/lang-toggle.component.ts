import { Component, inject } from '@angular/core';
import { TranslationService } from '../core/i18n/translation.service';
import { Idioma } from '../core/models/api.models';

/** Selector ES | EN: muestra ambas opciones y cuál está activa. */
@Component({
  selector: 'app-lang-toggle',
  template: `
    <div class="flex rounded-full bg-white/10 p-1 ring-1 ring-white/20" role="group" aria-label="Idioma / Language">
      @for (op of opciones; track op.id) {
        <button type="button" [attr.lang]="op.id" [attr.aria-pressed]="i18n.lang() === op.id" (click)="i18n.setLang(op.id)"
          [attr.aria-label]="op.nombre"
          class="min-h-9 min-w-11 rounded-full px-3 text-sm font-bold transition-colors"
          [class]="i18n.lang() === op.id ? 'bg-crema text-espresso' : 'text-crema/80 hover:text-crema'">
          {{ op.corto }}
        </button>
      }
    </div>
  `
})
export class LangToggleComponent {
  protected readonly i18n = inject(TranslationService);
  protected readonly opciones: { id: Idioma; corto: string; nombre: string }[] = [
    { id: 'es', corto: 'ES', nombre: 'Español' },
    { id: 'en', corto: 'EN', nombre: 'English' }
  ];
}
