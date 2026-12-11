import { Component, inject } from '@angular/core';
import { TranslationService } from '../core/i18n/translation.service';

@Component({
  selector: 'app-qr-invalido',
  template: `
    <main class="mx-auto flex min-h-[70dvh] max-w-md flex-col justify-center gap-3 px-6">
      <h1 class="text-3xl leading-tight font-extrabold text-hoja">{{ i18n.t('qr.invalidoTitulo') }}</h1>
      <p class="text-gris">{{ i18n.t('qr.invalidoTexto') }}</p>
    </main>
  `
})
export class QrInvalidoComponent {
  protected readonly i18n = inject(TranslationService);
}
