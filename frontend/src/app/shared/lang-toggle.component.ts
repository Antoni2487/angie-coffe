import { Component, inject } from '@angular/core';
import { TranslationService } from '../core/i18n/translation.service';

@Component({
  selector: 'app-lang-toggle',
  template: `
    <button type="button" (click)="i18n.toggle()"
      class="min-h-11 rounded-full border border-white/40 px-4 text-sm font-semibold text-white hover:bg-white/10"
      [attr.lang]="i18n.lang() === 'es' ? 'en' : 'es'">
      {{ i18n.t('idioma.cambiar') }}
    </button>
  `
})
export class LangToggleComponent {
  protected readonly i18n = inject(TranslationService);
}
