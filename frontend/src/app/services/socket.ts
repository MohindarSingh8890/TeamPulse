// =============================================
// TeamPulse Socket.io Service
// Handles real-time WebSocket connections
// =============================================

import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { AuthService } from './auth';
import { Observable, Subject } from 'rxjs';
import { Task, Comment } from '../models/models';
import { SOCKET_URL } from '../config/api-config';

@Injectable({
  providedIn: 'root'
})
export class SocketService {

  private socket: Socket | null = null;
  private connected = false;
  private projectRooms = new Set<number>();

  // Event subjects
  private taskCreatedSubject = new Subject<Task>();
  private taskUpdatedSubject = new Subject<Task>();
  private taskDeletedSubject = new Subject<{ id: number }>();
  private taskStatusChangedSubject = new Subject<Task>();
  private projectUpdatedSubject = new Subject<any>();
  private projectDeletedSubject = new Subject<{ id: number }>();
  private memberAddedSubject = new Subject<any>();
  private memberRemovedSubject = new Subject<{ userId: number }>();
  private commentAddedSubject = new Subject<Comment>();
  private commentDeletedSubject = new Subject<{ id: number }>();

  // Observable streams
  taskCreated$ = this.taskCreatedSubject.asObservable();
  taskUpdated$ = this.taskUpdatedSubject.asObservable();
  taskDeleted$ = this.taskDeletedSubject.asObservable();
  taskStatusChanged$ = this.taskStatusChangedSubject.asObservable();
  projectUpdated$ = this.projectUpdatedSubject.asObservable();
  projectDeleted$ = this.projectDeletedSubject.asObservable();
  memberAdded$ = this.memberAddedSubject.asObservable();
  memberRemoved$ = this.memberRemovedSubject.asObservable();
  commentAdded$ = this.commentAddedSubject.asObservable();
  commentDeleted$ = this.commentDeletedSubject.asObservable();

  constructor(private authService: AuthService) {}

  /**
   * Connect to the Socket.io server with auth credentials
   */
  connect(): void {
    if (this.connected || this.socket) return;

    const token = this.authService.getToken();
    const sessionKey = this.authService.getSessionKey();

    if (!token || !sessionKey) return;

    this.socket = io(SOCKET_URL, {
      auth: { token, sessionKey }
    });

    this.socket.on('connect', () => {
      console.log('🔌 Socket.io connected');
      this.connected = true;
      this.projectRooms.forEach(projectId => this.socket?.emit('joinProject', projectId));
    });

    this.socket.on('disconnect', () => {
      console.log('🔌 Socket.io disconnected');
      this.connected = false;
    });

    // Subscribe to events
    this.socket.on('taskCreated', (data: Task) => this.taskCreatedSubject.next(data));
    this.socket.on('taskUpdated', (data: Task) => this.taskUpdatedSubject.next(data));
    this.socket.on('taskDeleted', (data: { id: number }) => this.taskDeletedSubject.next(data));
    this.socket.on('taskStatusChanged', (data: Task) => this.taskStatusChangedSubject.next(data));
    this.socket.on('projectUpdated', (data: any) => this.projectUpdatedSubject.next(data));
    this.socket.on('projectDeleted', (data: { id: number }) => this.projectDeletedSubject.next(data));
    this.socket.on('memberAdded', (data: any) => this.memberAddedSubject.next(data));
    this.socket.on('memberRemoved', (data: { userId: number }) => this.memberRemovedSubject.next(data));
    this.socket.on('commentAdded', (data: Comment) => this.commentAddedSubject.next(data));
    this.socket.on('commentDeleted', (data: { id: number }) => this.commentDeletedSubject.next(data));
  }

  /**
   * Join a project room to receive real-time updates
   */
  joinProject(projectId: number): void {
    this.projectRooms.add(projectId);
    if (this.socket && this.connected) {
      this.socket.emit('joinProject', projectId);
    }
  }

  /**
   * Leave a project room
   */
  leaveProject(projectId: number): void {
    this.projectRooms.delete(projectId);
    if (this.socket && this.connected) {
      this.socket.emit('leaveProject', projectId);
    }
  }

  /**
   * Disconnect from the Socket.io server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.connected = false;
      this.projectRooms.clear();
    }
  }
}