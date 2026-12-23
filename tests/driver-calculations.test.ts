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

import { availableStaffCount, capacitySummary, defaultCrewForAssets, effectiveCapacity, isVanAsset, staffCanFillAssetPosition, staffHasRole, type FleetAsset, type StaffMember, type StaffRole } from '../lib/operations/fleet';

const fleetAsset = (overrides: Partial<FleetAsset> = {}): FleetAsset => ({
  id: 'asset-1', name: 'Shuttle 1', category: 'Van', capacityType: 'employee_transport',
  capacity: 12, capacityUnit: 'seats', status: 'available',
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
    fleetAsset({ id: 'car-hauler', capacityType: 'vehicle_transport', capacity: 8, capacityUnit: 'vehicle slots' }),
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


test('derives default crew from the selected fleet assets without duplicates', () => {
  assert.deepEqual(defaultCrewForAssets(['van-1', 'van-2'], [
    { assetId: 'van-1', staffId: 'driver-1' },
    { assetId: 'van-1', staffId: 'lead-1' },
    { assetId: 'van-2', staffId: 'driver-1' },
    { assetId: 'van-3', staffId: 'other' },
  ]), ['driver-1', 'lead-1']);
});

test('matches employee qualifications by role ID and legacy role name', () => {
  const roles: StaffRole[] = [{ id: 'driver', name: 'Driver', active: true }];
  assert.equal(staffHasRole({ id: '1', name: 'A', role: '', roleIds: ['driver'], shift: 'Regular', status: 'available', qualifications: '' }, 'driver', roles), true);
  assert.equal(staffHasRole({ id: '2', name: 'B', role: 'driver', shift: 'Regular', status: 'available', qualifications: '' }, 'driver', roles), true);
  assert.equal(staffHasRole({ id: '3', name: 'C', role: 'Lead', shift: 'Regular', status: 'available', qualifications: '' }, 'driver', roles), false);
});


test('identifies shuttle vans for dedicated staffing positions', () => {
  assert.equal(isVanAsset(fleetAsset({ category: 'Shuttle van' })), true);
  assert.equal(isVanAsset(fleetAsset({ category: 'Crew shuttle' })), true);
  assert.equal(isVanAsset(fleetAsset({ category: 'Car hauler' })), false);
});

test('requires Driver and Lead qualifications for dedicated van positions', () => {
  const roles: StaffRole[] = [
    { id: 'driver', name: 'Driver', active: true },
    { id: 'lead', name: 'Lead', active: true },
  ];
  const driver: StaffMember = { id: 'd', name: 'Driver', role: '', roleIds: ['driver'], shift: 'Regular', status: 'available', qualifications: '' };
  const lead: StaffMember = { id: 'l', name: 'Lead', role: 'Lead', shift: 'Regular', status: 'available', qualifications: '' };
  assert.equal(staffCanFillAssetPosition(driver, 'driver', roles), true);
  assert.equal(staffCanFillAssetPosition(driver, 'lead', roles), false);
  assert.equal(staffCanFillAssetPosition(lead, 'lead', roles), true);
  assert.equal(staffCanFillAssetPosition(lead, 'crew', roles), true);
});


import { findCustomerPricingRule, type CustomerPricingRule } from '../lib/operations/pricing';

const pricingRule = (overrides: Partial<CustomerPricingRule> = {}): CustomerPricingRule => ({
  id: 'rule-default', name: 'Default rule', customer: '', department: '', workType: '',
  position: '', billingMethod: 'labor', rate: 100, active: true, createdAt: '2026-12-23T00:00:00.000Z',
  ...overrides,
});

test('customer pricing chooses the most specific active matching rule', () => {
  const rules = [
    pricingRule({ id: 'wildcard', rate: 80 }),
    pricingRule({ id: 'customer', customer: 'Acme', rate: 90 }),
    pricingRule({ id: 'department-work', customer: 'Acme', department: 'Import', workType: 'RoRo', rate: 110 }),
    pricingRule({ id: 'position', customer: 'Acme', department: 'Import', workType: 'RoRo', position: 'driver', rate: 125 }),
  ];
  const match = findCustomerPricingRule(rules, {
    customer: 'ACME', department: 'Import', workType: 'RoRo', position: 'Lead Driver', billingMethod: 'labor',
  });
  assert.equal(match?.id, 'position');
  assert.equal(match?.rate, 125);
});

test('customer pricing excludes inactive and wrong billing-method rules', () => {
  const rules = [
    pricingRule({ id: 'inactive', customer: 'Acme', active: false, rate: 200 }),
    pricingRule({ id: 'vehicle', customer: 'Acme', billingMethod: 'vehicle', rate: 150 }),
  ];
  const match = findCustomerPricingRule(rules, {
    customer: 'Acme', department: '', workType: '', position: '', billingMethod: 'labor',
  });
  assert.equal(match, undefined);
});

test('customer pricing preserves settings order when specificity ties', () => {
  const rules = [
    pricingRule({ id: 'first', customer: 'Acme', rate: 105 }),
    pricingRule({ id: 'second', customer: 'Acme', rate: 115 }),
  ];
  const match = findCustomerPricingRule(rules, {
    customer: 'Acme', department: '', workType: '', position: 'Driver', billingMethod: 'labor',
  });
  assert.equal(match?.id, 'first');
});

test('customer pricing treats blank dimensions as wildcards and matches position case-insensitively', () => {
  const rule = pricingRule({ id: 'survey', position: 'survey', rate: 132 });
  const match = findCustomerPricingRule([rule], {
    customer: 'Any Account', department: 'Any Department', workType: 'Other', position: 'Lead Survey', billingMethod: 'labor',
  });
  assert.equal(match?.id, 'survey');
});
