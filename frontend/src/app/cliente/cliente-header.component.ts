import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslationService } from '../core/i18n/translation.service';
import { LangToggleComponent } from '../shared/lang-toggle.component';

@Component({
  selector: 'app-cliente-header',
  imports: [RouterLink, LangToggleComponent],
  template: `
    <header class="bg-hoja text-white">
      <div class="mx-auto flex max-w-2xl items-end justify-between gap-4 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-5">
        <div>
          <a [routerLink]="['/m', codigo()]" class="text-lg font-semibold tracking-tight text-white/85">{{ i18n.t('app.nombre') }}</a>
          @if (mesa(); as n) {
            <p class="text-5xl leading-none font-extrabold tracking-tight [font-variation-settings:'opsz'_96]">{{ i18n.t('carta.mesa', { n }) }}</p>
          }
        </div>
        <app-lang-toggle />
      </div>
    </header>
  `
})
export class ClienteHeaderComponent {
  protected readonly i18n = inject(TranslationService);
  readonly codigo = input.required<string>();
  readonly mesa = input<number | null>(null);
}
