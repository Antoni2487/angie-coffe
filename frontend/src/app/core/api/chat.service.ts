import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { ChatRequest, ChatRespuesta } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);

  /** El servidor dice si el asistente está configurado (tiene clave de la IA). */
  estado() {
    return this.http.get<{ disponible: boolean }>(`${environment.apiUrl}/chat`);
  }

  enviar(req: ChatRequest) {
    return this.http.post<ChatRespuesta>(`${environment.apiUrl}/chat`, req);
  }
}
