import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslationService } from '../core/i18n/translation.service';
import { LangToggleComponent } from '../shared/lang-toggle.component';
import { MarcaComponent } from '../shared/marca.component';
import { TizaComponent } from '../shared/tiza.component';

/** Encabezado del cliente: la pared de pizarra con el letrero de neón. */
@Component({
  selector: 'app-cliente-header',
  imports: [RouterLink, LangToggleComponent, MarcaComponent, TizaComponent],
  template: `
    <header class="relative isolate overflow-hidden bg-pizarra text-crema">
      <app-tiza class="text-tiza" />
      <div class="relative mx-auto flex max-w-6xl items-start justify-between gap-4 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-5 lg:px-8 lg:pt-8 lg:pb-7">
        <div>
          <a [routerLink]="['/m', codigo()]" class="inline-block rounded-lg" [attr.aria-label]="i18n.t('app.nombre')">
            <app-marca [tamano]="compacto() ? '2.4rem' : 'clamp(2.75rem, 9vw, 4rem)'" />
          </a>
          @if (mesa(); as n) {
            <p class="mt-3"><span class="etiqueta px-3.5 py-1 text-base">{{ i18n.t('carta.mesa', { n }) }}</span></p>
          }
        </div>
        <app-lang-toggle class="shrink-0" />
      </div>
    </header>
  `
})
export class ClienteHeaderComponent {
  protected readonly i18n = inject(TranslationService);
  readonly codigo = input.required<string>();
  readonly mesa = input<number | null>(null);
  readonly compacto = input(false);
}
