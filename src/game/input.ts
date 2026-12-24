import type { GameState, InputAction } from './types.ts';

export type ActionDispatcher = (action: InputAction) => void;

/**
 * Single unified input abstraction translating browser keyboard and pointer events
 * into semantic game actions.
 *
 * - Uses Pointer Events (`pointerdown`) exclusively on the game surface to avoid
 *   duplicate activation from overlapping touch/mouse/click handlers.
 * - Ignores repeated keydown events (`e.repeat`) and respects text input focus.
 * - Cleans up all listeners cleanly on `dispose()`.
 */
export class InputManager {
  private surface: HTMLElement | null = null;
  private readonly onAction: ActionDispatcher;
  private readonly getState: () => GameState;
  private disposed = false;
  private readonly boundKeyDown: (e: KeyboardEvent) => void;
  private readonly boundTouchStart: (e: TouchEvent) => void;
  private readonly boundWindowPointerDown: (e: PointerEvent) => void;
  private readonly usePointerEvents: boolean;

  constructor(getState: () => GameState, onAction: ActionDispatcher) {
    this.getState = getState;
    this.onAction = onAction;
    this.usePointerEvents = typeof window !== 'undefined' && 'PointerEvent' in window;
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundTouchStart = this.handleTouchStart.bind(this);
    this.boundWindowPointerDown = this.handleWindowPointerDown.bind(this);
  }

  public attach(_surface: HTMLElement): void {
    this.detach();
    if (this.usePointerEvents) {
      window.addEventListener('pointerdown', this.boundWindowPointerDown);
    } else {
      window.addEventListener('touchstart', this.boundTouchStart, { passive: true });
    }
    window.addEventListener('keydown', this.boundKeyDown, { passive: false });
  }

  public detach(): void {
    window.removeEventListener('touchstart', this.boundTouchStart);
    window.removeEventListener('pointerdown', this.boundWindowPointerDown);
    window.removeEventListener('keydown', this.boundKeyDown);
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.detach();
  }

  private handleScreenTap(target: EventTarget | null): void {
    if (this.disposed) return;
    const el = target as HTMLElement | null;
    if (
      el?.closest(
        'button, a, input, select, textarea, [role="button"], [role="dialog"], [role="tab"], [role="slider"], iframe, audio, video',
      )
    ) {
      return;
    }

    const state = this.getState();
    if (state === 'PLAYING') {
      this.onAction('FLAP');
    } else if (state === 'READY') {
      this.onAction('START');
    }
  }

  private handleTouchStart(e: TouchEvent): void {
    if (this.disposed || e.touches.length > 1) return;
    this.handleScreenTap(e.target);
  }

  private handleWindowPointerDown(e: PointerEvent): void {
    if (this.disposed) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!e.isPrimary) return;
    this.handleScreenTap(e.target);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.disposed) {
      return;
    }

    const target = e.target as HTMLElement | null;
    const tag = target?.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      target?.isContentEditable
    ) {
      return;
    }

    // Ignore held-key auto-repeat so holding Space never chains continuous flaps.
    if (e.repeat) {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
      }
      return;
    }

    // Let focused buttons handle their own Enter/Space natively to avoid double triggers.
    const isButtonFocused = tag === 'BUTTON' || tag === 'A';
    const state = this.getState();

    switch (e.code) {
      case 'Space':
      case 'ArrowUp': {
        if (isButtonFocused && e.code === 'Space') {
          return;
        }
        if (state === 'PLAYING') {
          e.preventDefault();
          this.onAction('FLAP');
        } else if (state === 'READY') {
          e.preventDefault();
          this.onAction('START');
        } else if (state === 'GAME_OVER' && e.code === 'Space') {
          e.preventDefault();
          this.onAction('RESTART');
        }
        break;
      }

      case 'Enter': {
        if (isButtonFocused) {
          return;
        }
        if (state === 'READY') {
          e.preventDefault();
          this.onAction('START');
        } else if (state === 'GAME_OVER') {
          e.preventDefault();
          this.onAction('RESTART');
        } else if (state === 'PAUSED') {
          e.preventDefault();
          this.onAction('RESUME');
        }
        break;
      }

      case 'Escape':
      case 'KeyP': {
        if (state === 'PLAYING') {
          e.preventDefault();
          this.onAction('PAUSE');
        } else if (state === 'PAUSED') {
          e.preventDefault();
          this.onAction('RESUME');
        }
        break;
      }

      case 'KeyM': {
        e.preventDefault();
        this.onAction('TOGGLE_MUTE');
        break;
      }

      case 'ShiftLeft':
      case 'ShiftRight':
      case 'KeyE': {
        if (state === 'PLAYING') {
          e.preventDefault();
          this.onAction('ABILITY');
        }
        break;
      }

      default:
        break;
    }
  }
}
