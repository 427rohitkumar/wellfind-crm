import { apiRequest } from './apiClient'

export const getSimulationStatus = () => apiRequest('/api/admin/simulation/status')

export const seedSimulationAreas = (areas) =>
  apiRequest('/api/admin/simulation/seed', {
    method: 'POST',
    body: JSON.stringify({ areas }),
  })

export const wipeSimulationData = (confirm) =>
  apiRequest('/api/admin/simulation/wipe', {
    method: 'POST',
    body: JSON.stringify({ confirm }),
  })
