import { Component, OnInit, inject, signal } from '@angular/core';
import { QRCodeComponent } from 'angularx-qrcode';
import { StaffService } from '../../core/api/staff.service';
import { MesaStaff } from '../../core/models/api.models';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-qr',
  imports: [QRCodeComponent],
  styles: `
    @media print {
      @page { size: A4; margin: 12mm; }
      .hoja-qr { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm; }
      .tarjeta-qr { break-inside: avoid; box-shadow: none !important; border: 1px solid #d7dcd2; }
    }
  `,
  template: `
    <main class="mx-auto max-w-[90rem] px-4 py-5 sm:px-6 print:max-w-none print:p-0">
      <div class="no-print mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-[1.75rem] font-extrabold tracking-tight text-espresso sm:text-3xl">Códigos QR por mesa</h1>
          <p class="mt-1 max-w-prose text-gris">
            Cada código abre la carta de su mesa. Imprímelos y pégalos en las mesas; si cambia el dominio de la página, vuelve a imprimirlos.
          </p>
        </div>
        <button type="button" class="btn-primario" (click)="imprimir()" [disabled]="mesas().length === 0">Imprimir</button>
      </div>

      @if (error()) {
        <p class="rounded-xl border border-vino/30 bg-vino/8 px-4 py-3 font-semibold text-vino" role="alert">
          No se pudieron cargar las mesas. Recarga la página.
        </p>
      }

      <ul class="hoja-qr grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        @for (m of mesas(); track m.id) {
          <li class="tarjeta-qr flex flex-col items-center rounded-3xl bg-papel px-6 pt-6 pb-5 text-center shadow-sm ring-1 ring-linea">
            <p class="font-neon pb-[0.3em] text-[2.6rem] leading-none text-espresso">Angie Coffee</p>
            <p class="-mt-[0.2em] text-xs font-semibold tracking-wide text-gris">Cafetería y fast food</p>
            <p class="etiqueta mt-4 px-4 py-1 text-lg">Mesa {{ m.numero }}</p>
            <div class="mt-4 rounded-2xl bg-white p-2 ring-1 ring-linea">
              <qrcode [qrdata]="link(m)" [width]="200" [margin]="1" errorCorrectionLevel="M"
                colorDark="#4a2c1d" elementType="svg" [ariaLabel]="'Código QR de la mesa ' + m.numero" />
            </div>
            <p class="mt-3 font-bold text-tinta">Escanea para ver la carta y pedir</p>
            <p class="text-sm text-gris" lang="en">Scan to see the menu and order</p>
            <div class="no-print mt-4 flex w-full items-center gap-2">
              <input class="campo min-w-0 flex-1 py-1.5 text-xs" readonly [value]="link(m)" [attr.aria-label]="'Link de la mesa ' + m.numero" />
              <button type="button" class="btn-secundario min-h-10 px-3 text-sm" (click)="copiar(m)">
                {{ copiado() === m.id ? 'Copiado' : 'Copiar' }}
              </button>
            </div>
          </li>
        }
      </ul>
    </main>
  `
})
export class QrComponent implements OnInit {
  private readonly staff = inject(StaffService);
  protected readonly mesas = signal<MesaStaff[]>([]);
  protected readonly error = signal(false);
  protected readonly copiado = signal<number | null>(null);
  private readonly base = environment.publicUrl || location.origin;

  ngOnInit(): void {
    this.staff.mesas().subscribe({
      next: m => this.mesas.set(m.filter(x => x.activa)),
      error: () => this.error.set(true)
    });
  }

  protected link(m: MesaStaff): string {
    return `${this.base}/m/${m.codigo}`;
  }

  protected copiar(m: MesaStaff): void {
    void navigator.clipboard?.writeText(this.link(m)).then(() => {
      this.copiado.set(m.id);
      setTimeout(() => this.copiado.set(null), 2000);
    });
  }

  protected imprimir(): void {
    window.print();
  }
}
