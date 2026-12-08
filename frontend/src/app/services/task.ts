import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Task, Comment } from '../models/models';
import { API_BASE_URL } from '../config/api-config';

@Injectable({
  providedIn: 'root'
})
export class TaskService {

  private apiUrl = `${API_BASE_URL}/tasks`;

  constructor(private http: HttpClient) {}

  getTasks(): Observable<Task[]> {
    return this.http.get<Task[]>(this.apiUrl);
  }

  getMyTasks(): Observable<Task[]> {
    return this.http.get<Task[]>(`${this.apiUrl}/my`);
  }

  getProjectTasks(projectId: number): Observable<Task[]> {
    return this.http.get<Task[]>(`${API_BASE_URL}/projects/${projectId}/tasks`);
  }

  createTask(title: string, description: string, projectId: number, status = 'todo', assignedTo?: number): Observable<Task> {
    const body: any = { title, description, projectId, status };
    if (assignedTo !== undefined && assignedTo !== null) body.assignedTo = assignedTo;
    return this.http.post<Task>(this.apiUrl, body);
  }

  updateTask(id: number, title: string, description: string, status: string, assignedTo?: number | null): Observable<Task> {
    const body: any = { title, description, status };
    if (assignedTo !== undefined) body.assignedTo = assignedTo;
    return this.http.put<Task>(`${this.apiUrl}/${id}`, body);
  }

  updateTaskStatus(id: number, status: string): Observable<Task> {
    return this.http.patch<Task>(`${this.apiUrl}/${id}/status`, { status });
  }

  deleteTask(id: number): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`);
  }

  // Comment methods
  getTaskComments(taskId: number): Observable<Comment[]> {
    return this.http.get<Comment[]>(`${this.apiUrl}/${taskId}/comments`);
  }

  addComment(taskId: number, content: string): Observable<Comment> {
    return this.http.post<Comment>(`${this.apiUrl}/${taskId}/comments`, { content });
  }

  deleteComment(commentId: number): Observable<any> {
    return this.http.delete<any>(`${API_BASE_URL}/comments/${commentId}`);
  }
}