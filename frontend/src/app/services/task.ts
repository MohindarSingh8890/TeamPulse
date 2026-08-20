import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth';

@Injectable({
  providedIn: 'root'
})
export class TaskService {

  private apiUrl = 'http://localhost:5000/api/tasks';

  constructor(private http: HttpClient, private authService: AuthService) {}

  getTasks(): Observable<any[]> {
    return this.http.get<any[]>(this.apiUrl);
  }

  getMyTasks(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/my`);
  }

  getProjectTasks(projectId: number): Observable<any[]> {
    return this.http.get<any[]>(`http://localhost:5000/api/projects/${projectId}/tasks`);
  }

  createTask(title: string, description: string, projectId: number, status = 'todo', assignedTo?: number): Observable<any> {
    const body: any = { title, description, projectId, status };
    if (assignedTo !== undefined && assignedTo !== null) body.assignedTo = assignedTo;
    return this.http.post<any>(this.apiUrl, body);
  }

  updateTask(id: number, title: string, description: string, status: string, assignedTo?: number | null): Observable<any> {
    const body: any = { title, description, status };
    if (assignedTo !== undefined) body.assignedTo = assignedTo;
    return this.http.put<any>(`${this.apiUrl}/${id}`, body);
  }

  updateTaskStatus(id: number, status: string): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/${id}/status`, { status });
  }

  deleteTask(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`);
  }

  // Comment methods
  getTaskComments(taskId: number): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/${taskId}/comments`);
  }

  addComment(taskId: number, content: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/${taskId}/comments`, { content });
  }

  deleteComment(commentId: number): Observable<any> {
    return this.http.delete<any>(`http://localhost:5000/api/comments/${commentId}`);
  }
}
