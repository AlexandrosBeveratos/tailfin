export interface AircraftActionStatus {
  readonly busy: boolean;
  readonly following: boolean;
  readonly elapsedSeconds: number;
}

export interface AircraftActionControls {
  triggerAircraftAction(): boolean;
  getAircraftAction(): AircraftActionStatus | null;
  setActionCamera(enabled: boolean): void;
}

export interface AircraftActionSound {
  readonly kind: 'airdrop';
  readonly time: number;
  readonly distanceM: number;
  readonly loads: readonly {
    readonly age: number;
    readonly distanceM: number;
    readonly pan: number;
  }[];
}
