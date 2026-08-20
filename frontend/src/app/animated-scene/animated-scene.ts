import { AfterViewInit, Component, ElementRef, Input, NgZone, OnDestroy, ViewChild } from '@angular/core';

export type CharacterState =
  | 'IDLE'
  | 'EMAIL_FOCUS'
  | 'EMAIL_TYPING'
  | 'PASSWORD_FOCUS'
  | 'PASSWORD_VISIBLE'
  | 'LOGIN_ERROR'
  | 'LOGIN_SUCCESS';

@Component({
  selector: 'app-animated-scene',
  imports: [],
  templateUrl: './animated-scene.html',
  styleUrl: './animated-scene.css'
})
export class AnimatedSceneComponent implements AfterViewInit, OnDestroy {
  /** Current interaction state driving the characters' reactions. */
  @Input() state: CharacterState = 'IDLE';
  /** True while the user is typing in the email field. */
  @Input() typing: boolean = false;

  @ViewChild('sceneRoot') private sceneRoot?: ElementRef<HTMLElement>;
  private frameId: number | null = null;
  private latestPointer: PointerEvent | null = null;
  private pointerListener = (event: PointerEvent) => this.trackPointer(event);

  constructor(private readonly zone: NgZone) {}

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => window.addEventListener('pointermove', this.pointerListener, { passive: true }));
  }

  ngOnDestroy(): void {
    window.removeEventListener('pointermove', this.pointerListener);
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
  }

  private trackPointer(event: PointerEvent): void {
    this.latestPointer = event;
    if (this.frameId !== null || this.state !== 'IDLE') return;
    this.frameId = requestAnimationFrame(() => {
      this.frameId = null;
      const root = this.sceneRoot?.nativeElement;
      const pointer = this.latestPointer;
      if (!root || !pointer || this.state !== 'IDLE') return;
      const box = root.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (pointer.clientX - box.left) / box.width * 2 - 1));
      const y = Math.max(-1, Math.min(1, (pointer.clientY - box.top) / box.height * 2 - 1));
      root.style.setProperty('--pointer-x', (x * 2.2).toFixed(2) + 'px');
      root.style.setProperty('--pointer-y', (y * 1.4).toFixed(2) + 'px');
    });
  }
}
