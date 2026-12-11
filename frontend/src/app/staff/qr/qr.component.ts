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
    <main class="mx-auto max-w-6xl px-5 py-6 print:max-w-none print:p-0">
      <div class="no-print mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-3xl font-extrabold tracking-tight">Códigos QR por mesa</h1>
          <p class="mt-1 max-w-prose text-gris">
            Cada código abre la carta de su mesa. Imprímelos y pégalos en las mesas; si cambia el dominio de la página, vuelve a imprimirlos.
          </p>
        </div>
        <button type="button" class="btn-primario" (click)="imprimir()" [disabled]="mesas().length === 0">Imprimir</button>
      </div>

      @if (error()) {
        <p class="rounded-xl border border-cereza/30 bg-cereza/8 px-4 py-3 font-semibold text-cereza" role="alert">
          No se pudieron cargar las mesas. Recarga la página.
        </p>
      }

      <ul class="hoja-qr grid grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] gap-6">
        @for (m of mesas(); track m.id) {
          <li class="tarjeta-qr flex flex-col items-center rounded-2xl bg-white px-6 pt-6 pb-5 text-center ring-1 ring-linea">
            <p class="font-semibold text-gris">Angie Coffe</p>
            <p class="text-6xl leading-none font-extrabold tracking-tight text-hoja">Mesa {{ m.numero }}</p>
            <qrcode class="mt-3" [qrdata]="link(m)" [width]="220" [margin]="1" errorCorrectionLevel="M"
              colorDark="#1f3a2e" elementType="svg" [ariaLabel]="'Código QR de la mesa ' + m.numero" />
            <p class="mt-2 font-semibold">Escanea para ver la carta y pedir</p>
            <p class="text-sm text-gris" lang="en">Scan to see the menu and order</p>
            <div class="no-print mt-4 flex w-full items-center gap-2">
              <input class="campo min-w-0 flex-1 py-1.5 text-xs" readonly [value]="link(m)" [attr.aria-label]="'Link de la mesa ' + m.numero" />
              <button type="button" class="btn-secundario min-h-9 px-3 text-sm" (click)="copiar(m)">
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
