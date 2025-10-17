import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface RegistrationRequest {
  title: 'Mr' | 'Miss';
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  city: string;
  country: string;
}

export interface RegistrationResponse {
  id: string;
  title: 'Mr' | 'Miss';
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  city: string;
  country: string;
  source: 'form' | 'excel';
  createdAt: string;
  updatedAt: string;
}

export interface RegistrationListResponse {
  success: boolean;
  data: {
    registrations: RegistrationResponse[];
    pagination: {
      currentPage: number;
      totalPages: number;
      totalItems: number;
      itemsPerPage: number;
    };
  };
}

export interface ExcelImportResponse {
  success: boolean;
  message: string;
  data: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    savedRegistrations: number;
    parseErrors: string[];
    saveErrors: string[];
    registrations: RegistrationResponse[];
  };
}

@Injectable({ providedIn: 'root' })
export class RegistrationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api';

  register(payload: RegistrationRequest): Observable<{ success: boolean; data: RegistrationResponse; message: string }> {
    return this.http.post<{ success: boolean; data: RegistrationResponse; message: string }>(`${this.baseUrl}/register`, payload);
  }

  getAllRegistrations(page: number = 1, limit: number = 10, source?: string): Observable<RegistrationListResponse> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('limit', limit.toString());
    
    if (source) {
      params = params.set('source', source);
    }
    
    return this.http.get<RegistrationListResponse>(`${this.baseUrl}/register`, { params });
  }

  getRegistrationById(id: string): Observable<{ success: boolean; data: RegistrationResponse }> {
    return this.http.get<{ success: boolean; data: RegistrationResponse }>(`${this.baseUrl}/register/${id}`);
  }

  updateRegistration(id: string, payload: RegistrationRequest): Observable<{ success: boolean; data: RegistrationResponse; message: string }> {
    return this.http.put<{ success: boolean; data: RegistrationResponse; message: string }>(`${this.baseUrl}/register/${id}`, payload);
  }

  deleteRegistration(id: string): Observable<{ success: boolean; message: string }> {
    return this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/register/${id}`);
  }

  importExcel(file: File): Observable<ExcelImportResponse> {
    const formData = new FormData();
    formData.append('excelFile', file);
    
    return this.http.post<ExcelImportResponse>(`${this.baseUrl}/register/import`, formData);
  }

  downloadTemplate(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/register/template/download`, { responseType: 'blob' });
  }
}
