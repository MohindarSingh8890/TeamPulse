import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth';

@Injectable({
  providedIn: 'root'
})
export class ProjectService {

  private apiUrl = 'http://localhost:5000/api/projects';

  constructor(private http: HttpClient, private authService: AuthService) {}

  getProjects(): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl);
  }

  getProject(id: number): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/${id}`);
  }

  createProject(name: string, description: string): Observable<any> {
    return this.http.post<any>(this.apiUrl, { name, description });
  }

  updateProject(id: number, name: string, description: string): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}`, { name, description });
  }

  deleteProject(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`);
  }

  getProjectMembers(projectId: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/${projectId}/members`);
  }

  assignMemberToProject(projectId: number, userId: number): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${projectId}/members`, { userId });
  }

  removeMemberFromProject(projectId: number, userId: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${projectId}/members/${userId}`);
  }

  getMyProjects(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/my`);
  }
}