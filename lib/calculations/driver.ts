/**
 * Pure calculation engine for automotive port vehicle-movement planning.
 * All durations are minutes. UI components should call these functions rather
 * than duplicating scheduling arithmetic.
 */

export interface CalcInputs {
  cars: number;
  driveTime: number;
  shuttleWait: number;
  rideBack: number;
  loadTime: number;
  deadline: number;
}

export interface ShuttleInputs {
  shuttleSeats: number;
  shuttleCount: number;
  shuttleCycleTime: number;
}

export interface ShuttleAssessment {
  isBottleneck: boolean;
  msg: string;
}

export function cycleTime(input: CalcInputs): number {
  return input.loadTime + input.driveTime + input.shuttleWait + input.rideBack;
}

export function carsPerDriver(input: CalcInputs): number {
  const cycle = cycleTime(input);
  const firstMove = input.loadTime + input.driveTime;
  if (input.deadline < firstMove || cycle <= 0) return 0;
  return 1 + Math.floor((input.deadline - firstMove) / cycle);
}

export function minDrivers(input: CalcInputs): number {
  const perDriver = carsPerDriver(input);
  if (perDriver <= 0) return Infinity;
  return Math.ceil(input.cars / perDriver);
}

export function completionTime(input: CalcInputs, driverCount: number): number {
  if (driverCount <= 0) return Infinity;
  const carsPerPerson = Math.ceil(input.cars / driverCount);
  if (carsPerPerson <= 0) return 0;
  return (carsPerPerson - 1) * cycleTime(input) + input.loadTime + input.driveTime;
}

export function utilization(input: CalcInputs, driverCount: number): number {
  if (driverCount <= 0 || input.deadline <= 0) return 0;
  const completion = completionTime(input, driverCount);
  if (!Number.isFinite(completion)) return 0;
  return (completion / input.deadline) * 100;
}

export function shuttleBottleneck(
  input: CalcInputs,
  driverCount: number,
  shuttle: ShuttleInputs,
): ShuttleAssessment {
  if (shuttle.shuttleCycleTime <= 0 || shuttle.shuttleSeats <= 0 || shuttle.shuttleCount <= 0) {
    return { isBottleneck: false, msg: '' };
  }
  const cycle = cycleTime(input);
  if (cycle <= 0 || driverCount <= 0) return { isBottleneck: false, msg: '' };

  const driverDemandPerMin = driverCount / cycle;
  const shuttleThroughputPerMin =
    (shuttle.shuttleSeats * shuttle.shuttleCount) / shuttle.shuttleCycleTime;

  if (driverDemandPerMin > shuttleThroughputPerMin) {
    return {
      isBottleneck: true,
      msg: `Shuttle capacity is a bottleneck. Drivers need ${driverDemandPerMin.toFixed(1)} seats/min but shuttles provide ${shuttleThroughputPerMin.toFixed(1)} seats/min.`,
    };
  }
  return {
    isBottleneck: false,
    msg: `Shuttle capacity is sufficient (${shuttleThroughputPerMin.toFixed(1)} seats/min available vs ${driverDemandPerMin.toFixed(1)} needed).`,
  };
}

export function formatTime(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 0) return '—';
  const totalMinutes = Math.round(minutes);
  const hours = Math.floor(totalMinutes / 60);
  const remainder = totalMinutes % 60;
  return hours === 0 ? `${remainder}m` : `${hours}h ${remainder}m`;
}

export interface PortMovementJob {
  id: string;
  reference: string;
  vesselOrYard: string;
  pickupLocation: string;
  dropoffLocation: string;
  vehicleCount: number;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  targetStart: string;
  targetDeadline: string;
  status: 'planned' | 'ready' | 'in_progress' | 'completed' | 'on_hold';
}

export interface PortVehicleBatch {
  id: string;
  jobId: string;
  batchReference: string;
  vehicleCount: number;
  pickupLocation: string;
  dropoffLocation: string;
  estimatedDriveMinutes: number;
  handoffMinutesPerVehicle: number;
}

export interface DriverShift {
  id: string;
  driverReference: string;
  shiftStart: string;
  shiftEnd: string;
  breakMinutes: number;
  available: boolean;
}

export interface ShuttleAsset {
  id: string;
  name: string;
  passengerSeats: number;
  cycleMinutes: number;
  available: boolean;
}

/** Net productive minutes available in a shift after unpaid/unavailable breaks. */
export function productiveShiftMinutes(shift: Pick<DriverShift, 'shiftStart' | 'shiftEnd' | 'breakMinutes'>): number {
  const start = new Date(shift.shiftStart).getTime();
  const end = new Date(shift.shiftEnd).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 0;
  return Math.max(0, (end - start) / 60_000 - Math.max(0, shift.breakMinutes));
}

/** Aggregate seats-per-minute across available shuttles. */
export function shuttleCapacity(shuttles: ShuttleAsset[]): number {
  return shuttles
    .filter((shuttle) => shuttle.available && shuttle.passengerSeats > 0 && shuttle.cycleMinutes > 0)
    .reduce((total, shuttle) => total + shuttle.passengerSeats / shuttle.cycleMinutes, 0);
}
