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
