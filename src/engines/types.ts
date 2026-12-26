export type Unsubscribe = () => void;

export interface Disposable {
  dispose(): void;
}

export interface EngineLifecycle extends Disposable {
  readonly id: string;
  init(): void;
}

