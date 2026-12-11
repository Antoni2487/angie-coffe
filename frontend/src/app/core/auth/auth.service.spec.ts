import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });

  it('login guarda la sesión y isLoggedIn es true', () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const expira = new Date(Date.now() + 60_000).toISOString();

    auth.login('angie', 'x').subscribe();
    http.expectOne(`${environment.apiUrl}/auth/login`).flush({ token: 'abc', expiraEn: expira });

    expect(auth.isLoggedIn()).toBe(true);
    expect(auth.token()).toBe('abc');
  });

  it('token expirado → isLoggedIn false', () => {
    localStorage.setItem('ac.session', JSON.stringify({ token: 'abc', expiraEn: new Date(Date.now() - 1000).toISOString() }));
    const auth = TestBed.inject(AuthService);
    expect(auth.isLoggedIn()).toBe(false);
    expect(auth.token()).toBeNull();
  });

  it('logout borra la sesión', () => {
    localStorage.setItem('ac.session', JSON.stringify({ token: 'abc', expiraEn: new Date(Date.now() + 60_000).toISOString() }));
    const auth = TestBed.inject(AuthService);
    auth.logout();
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('ac.session')).toBeNull();
  });
});
