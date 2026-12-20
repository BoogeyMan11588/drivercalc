import test from 'node:test';
import assert from 'node:assert/strict';
import {
  carsPerDriver,
  completionTime,
  cycleTime,
  formatTime,
  minDrivers,
  productiveShiftMinutes,
  shuttleCapacity,
  utilization,
} from '../lib/calculations/driver';

const standard = {
  cars: 50,
  driveTime: 30,
  shuttleWait: 10,
  rideBack: 25,
  loadTime: 5,
  deadline: 480,
};

test('calculates one full driver cycle', () => {
  assert.equal(cycleTime(standard), 70);
});

test('calculates drivers required within deadline', () => {
  assert.equal(carsPerDriver(standard), 7);
  assert.equal(minDrivers(standard), 8);
});

test('calculates completion time for assigned drivers', () => {
  assert.equal(completionTime(standard, 8), 455);
});

test('reports utilization above 100 percent when the deadline is missed', () => {
  assert.equal(utilization({ ...standard, deadline: 300 }, 8), (455 / 300) * 100);
});

test('handles a zero-duration cycle without inventing unlimited throughput', () => {
  const zero = { ...standard, driveTime: 0, shuttleWait: 0, rideBack: 0, loadTime: 0 };
  assert.equal(carsPerDriver(zero), 0);
  assert.equal(minDrivers(zero), Infinity);
});

test('rounds total minutes before splitting hours and minutes', () => {
  assert.equal(formatTime(119.6), '2h 0m');
  assert.equal(formatTime(59.6), '1h 0m');
});

test('calculates productive shift time after breaks', () => {
  assert.equal(productiveShiftMinutes({
    shiftStart: '2026-01-01T07:00:00Z',
    shiftEnd: '2026-01-01T15:30:00Z',
    breakMinutes: 30,
  }), 480);
});

test('aggregates capacity only from available shuttles', () => {
  assert.equal(shuttleCapacity([
    { id: '1', name: 'Van 1', passengerSeats: 8, cycleMinutes: 40, available: true },
    { id: '2', name: 'Van 2', passengerSeats: 10, cycleMinutes: 50, available: true },
    { id: '3', name: 'Out of service', passengerSeats: 12, cycleMinutes: 40, available: false },
  ]), 0.4);
});

import { availableStaffCount, capacitySummary, effectiveCapacity, type FleetAsset, type StaffMember } from '../lib/operations/fleet';

const fleetAsset = (overrides: Partial<FleetAsset> = {}): FleetAsset => ({
  id: 'asset-1', name: 'Shuttle 1', category: 'Van', capacityType: 'employee_transport',
  capacity: 12, capacityUnit: 'seats', cycleMinutes: 30, status: 'available',
  assignedStaff: 1, notes: '', ...overrides,
});

test('operational capacity is zero for unavailable assets', () => {
  assert.equal(effectiveCapacity(fleetAsset({ status: 'maintenance' })), 0);
  assert.equal(effectiveCapacity(fleetAsset({ status: 'out_of_service' })), 0);
  assert.equal(effectiveCapacity(fleetAsset()), 12);
});

test('workforce equipment requires assigned staff to contribute capacity', () => {
  assert.equal(effectiveCapacity(fleetAsset({ capacityType: 'workforce_equipment', assignedStaff: 0 })), 0);
  assert.equal(effectiveCapacity(fleetAsset({ capacityType: 'workforce_equipment', assignedStaff: 3 })), 12);
});

test('capacity summary keeps the three capacity types separate', () => {
  const result = capacitySummary([
    fleetAsset(),
    fleetAsset({ id: 'car-hauler', capacityType: 'vehicle_transport', capacity: 8, capacityUnit: 'vehicles / cycle' }),
    fleetAsset({ id: 'crew', capacityType: 'workforce_equipment', capacity: 5, capacityUnit: 'workers / shift' }),
  ]);
  assert.equal(result.totalAssets, 3);
  assert.equal(result.availableAssets, 3);
  assert.equal(result.capacity.employee_transport, 12);
  assert.equal(result.capacity.vehicle_transport, 8);
  assert.equal(result.capacity.workforce_equipment, 5);
});

test('counts only available staff', () => {
  const roster: StaffMember[] = [
    { id: '1', name: 'A', role: 'Driver', shift: 'Day', status: 'available', qualifications: '' },
    { id: '2', name: 'B', role: 'Driver', shift: 'Day', status: 'assigned', qualifications: '' },
    { id: '3', name: 'C', role: 'Tech', shift: 'Night', status: 'off_duty', qualifications: '' },
  ];
  assert.equal(availableStaffCount(roster), 1);
});
