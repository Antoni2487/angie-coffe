import { Component, inject } from '@angular/core';
import { TranslationService } from '../core/i18n/translation.service';

@Component({
  selector: 'app-qr-invalido',
  template: `
    <main class="mx-auto flex min-h-[60dvh] max-w-md flex-col justify-center gap-3 px-6 py-12">
      <svg viewBox="0 0 64 64" class="size-14 text-espresso" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
        <rect x="8" y="8" width="18" height="18" rx="3" /><rect x="38" y="8" width="18" height="18" rx="3" /><rect x="8" y="38" width="18" height="18" rx="3" />
        <path d="M40 40l14 14M54 40 40 54" />
      </svg>
      <h1 class="text-3xl leading-tight font-extrabold text-espresso">{{ i18n.t('qr.invalidoTitulo') }}</h1>
      <p class="text-lg text-gris">{{ i18n.t('qr.invalidoTexto') }}</p>
    </main>
  `
})
export class QrInvalidoComponent {
  protected readonly i18n = inject(TranslationService);
}
