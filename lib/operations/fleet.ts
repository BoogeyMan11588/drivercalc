export type CapacityType = 'vehicle_transport' | 'employee_transport' | 'workforce_equipment';
export type AssetStatus = 'available' | 'assigned' | 'maintenance' | 'out_of_service';

export interface FleetAsset {
  id: string;
  name: string;
  category: string;
  capacityType: CapacityType;
  capacity: number;
  capacityUnit: string;
  status: AssetStatus;
  assignedStaff: number;
  notes: string;
}

export interface StaffRole {
  id: string;
  name: string;
  active: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string;
  shift: string;
  status: 'available' | 'assigned' | 'off_duty';
  qualifications: string;
}

export function effectiveCapacity(asset: FleetAsset): number {
  if (asset.status === 'maintenance' || asset.status === 'out_of_service') return 0;
  if (!Number.isFinite(asset.capacity) || asset.capacity <= 0) return 0;
  if (asset.capacityType === 'workforce_equipment' && asset.assignedStaff <= 0) return 0;
  return asset.capacity;
}

export function capacitySummary(assets: FleetAsset[]) {
  return assets.reduce((summary, asset) => {
    const value = effectiveCapacity(asset);
    summary.totalAssets += 1;
    if (asset.status === 'available') summary.availableAssets += 1;
    if (asset.status === 'maintenance' || asset.status === 'out_of_service') summary.unavailableAssets += 1;
    summary.capacity[asset.capacityType] = (summary.capacity[asset.capacityType] ?? 0) + value;
    return summary;
  }, {
    totalAssets: 0,
    availableAssets: 0,
    unavailableAssets: 0,
    capacity: {} as Record<CapacityType, number>,
  });
}

export function availableStaffCount(staff: StaffMember[]): number {
  return staff.filter((person) => person.status === 'available').length;
}
