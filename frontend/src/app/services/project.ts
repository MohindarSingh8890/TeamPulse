import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Project, ProjectMember } from '../models/models';
import { API_BASE_URL } from '../config/api-config';

@Injectable({
  providedIn: 'root'
})
export class ProjectService {

  private apiUrl = `${API_BASE_URL}/projects`;

  constructor(private http: HttpClient) {}

  getProjects(): Observable<Project[]> {
    return this.http.get<Project[]>(this.apiUrl);
  }

  getProject(id: number): Observable<Project> {
    return this.http.get<Project>(`${this.apiUrl}/${id}`);
  }

  createProject(name: string, description: string): Observable<Project> {
    return this.http.post<Project>(this.apiUrl, { name, description });
  }

  updateProject(id: number, name: string, description: string): Observable<Project> {
    return this.http.put<Project>(`${this.apiUrl}/${id}`, { name, description });
  }

  deleteProject(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`);
  }

  getProjectMembers(projectId: number): Observable<ProjectMember[]> {
    return this.http.get<ProjectMember[]>(`${this.apiUrl}/${projectId}/members`);
  }

  assignMemberToProject(projectId: number, userId: number): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${projectId}/members`, { userId });
  }

  removeMemberFromProject(projectId: number, userId: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${projectId}/members/${userId}`);
  }

  getMyProjects(): Observable<Project[]> {
    return this.http.get<Project[]>(`${this.apiUrl}/my`);
  }
}