import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginResponse } from '../models/api.models';

const CLAVE = 'ac.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly sesion = signal<LoginResponse | null>(this.leer());

  token(): string | null {
    const s = this.sesion();
    if (!s) return null;
    if (new Date(s.expiraEn).getTime() <= Date.now()) {
      this.limpiar();
      return null;
    }
    return s.token;
  }

  isLoggedIn(): boolean {
    return this.token() !== null;
  }

  login(usuario: string, password: string): Observable<void> {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/login`, { usuario, password }).pipe(
      map(r => {
        localStorage.setItem(CLAVE, JSON.stringify(r));
        this.sesion.set(r);
      })
    );
  }

  logout(redirigir = false): void {
    this.limpiar();
    if (redirigir) void this.router.navigate(['/staff/login']);
  }

  private limpiar(): void {
    localStorage.removeItem(CLAVE);
    this.sesion.set(null);
  }

  private leer(): LoginResponse | null {
    try {
      const raw = localStorage.getItem(CLAVE);
      return raw ? (JSON.parse(raw) as LoginResponse) : null;
    } catch {
      return null;
    }
  }
}
