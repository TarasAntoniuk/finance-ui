import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { injectApiUrl } from '../../../core/api/api-url';

const RESOURCE = '/api/admin/external-rate-sync/ecb';

export type SyncScope = 'daily' | 'history';

export interface SyncResult {
  readonly success: boolean;
  readonly saved: number;
}

@Injectable({ providedIn: 'root' })
export class RateSyncApi {
  private readonly http = inject(HttpClient);
  private readonly url = injectApiUrl();

  sync(scope: SyncScope): Observable<SyncResult> {
    return this.http.post<SyncResult>(this.url(`${RESOURCE}/${scope}`), null);
  }
}
