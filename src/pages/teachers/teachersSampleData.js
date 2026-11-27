// Sample dataset for Teachers Management UI
// Clearly marked as UI-Only Sample Data per project requirements

export const REGISTRATION_FEE_CONFIG = {
  paid: { label: 'Paid', variant: 'success' },
  pending: { label: 'Pending', variant: 'warning' },
  failed: { label: 'Failed', variant: 'danger' },
  waived: { label: 'Waived', variant: 'info' },
}

export const KYC_CONFIG = {
  verified: { label: 'Verified', variant: 'success' },
  under_review: { label: 'Under Review', variant: 'warning' },
  pending: { label: 'Pending', variant: 'info' },
  rejected: { label: 'Rejected', variant: 'danger' },
}

export const ALLOCATION_CONFIG = {
  allocated: { label: 'Allocated', variant: 'success' },
  partially_allocated: { label: 'Partially Allocated', variant: 'warning' },
  unallocated: { label: 'Unallocated', variant: 'neutral' },
}

export const ACCOUNT_CONFIG = {
  active: { label: 'Active', variant: 'success' },
  inactive: { label: 'Inactive', variant: 'neutral' },
  suspended: { label: 'Suspended', variant: 'danger' },
}

export const initialTeachersData = []
