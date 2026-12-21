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

export const STAFF_ROLES_STORAGE_KEY = 'drivercalc-staff-roles';
export const DEFAULT_STAFF_ROLES: StaffRole[] = [
  { id: 'driver', name: 'Driver', active: true },
  { id: 'lead', name: 'Lead', active: true },
  { id: 'battery-technician', name: 'Battery Technician', active: true },
  { id: 'shuttle-driver', name: 'Shuttle Driver', active: true },
  { id: 'yard-coordinator', name: 'Yard Coordinator', active: true },
  { id: 'supervisor', name: 'Supervisor', active: true },
  { id: 'general-labor', name: 'General Labor', active: true },
];

export interface StaffMember {
  id: string;
  name: string;
  /** Legacy free-text role retained for compatibility with existing roster data. */
  role: string;
  /** Configurable employee qualifications; may include inactive role IDs already assigned. */
  roleIds?: string[];
  shift: string;
  status: 'available' | 'assigned' | 'off_duty';
  qualifications: string;
  /** Optional operational context used when reviewing overtime assignments. */
  department?: string;
  /** Date used as a seniority reference; displayed only, never auto-ranked. */
  seniorityDate?: string;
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

/** Upgrade legacy free-text roles to matching configurable role IDs without discarding the original value. */
export function normalizeStaffMember(member: StaffMember, roles: StaffRole[]): StaffMember {
  if (Array.isArray(member.roleIds)) return member;
  const legacyRole = member.role?.trim().toLocaleLowerCase();
  const match = legacyRole ? roles.find((role) => role.name.trim().toLocaleLowerCase() === legacyRole) : undefined;
  return { ...member, roleIds: match ? [match.id] : [] };
}


export interface StaffAssetAssignment {
  assetId: string;
  staffId: string;
}

/** Returns the unique employees assigned to any selected fleet asset. */
export function defaultCrewForAssets(assetIds: string[], assignments: StaffAssetAssignment[]): string[] {
  const selected = new Set(assetIds);
  return [...new Set(assignments.filter((item) => selected.has(item.assetId)).map((item) => item.staffId))];
}

/** Match a configured qualification, including legacy free-text role records. */
export function staffHasRole(member: StaffMember, roleId: string, roles: StaffRole[]): boolean {
  if (member.roleIds?.includes(roleId)) return true;
  const role = roles.find((item) => item.id === roleId);
  return Boolean(role && member.role?.trim().toLocaleLowerCase() === role.name.trim().toLocaleLowerCase());
}

export type AssetStaffPosition = 'driver' | 'lead' | 'crew';

/** Shuttle vans have dedicated driver and lead positions; other assets use general crew. */
export function isVanAsset(asset: FleetAsset): boolean {
  return /van|shuttle/i.test(asset.category);
}

/** Driver and Lead assignments require the matching employee qualification. */
export function staffCanFillAssetPosition(member: StaffMember, position: AssetStaffPosition, roles: StaffRole[]): boolean {
  return position === 'crew' || staffHasRole(member, position, roles);
}
