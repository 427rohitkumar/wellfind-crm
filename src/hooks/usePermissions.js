import { useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { grantsFor } from '@/services/roles'

/** `can('students')` = may view; `can('students', 'write')` = may change. Strictly scoped to activeRole. */
export function usePermissions() {
  const { user, activeRole } = useAuth()
  const currentRole = activeRole || user?.activeRole || user?.role

  const can = useCallback(
    (module, level = 'read') => {
      if (!user || !currentRole) return false

      // When acting as super_admin, full access to administrative modules
      if (currentRole === 'super_admin') {
        return true
      }

      // Teacher and student portals have no admin module grants
      if (currentRole === 'teacher' || currentRole === 'student') {
        return false
      }

      // Strictly derive permissions for the currently active staff role
      const grants = grantsFor(currentRole, user.roles || [])
      if (grants) {
        const have = grants[module]
        if (!have) return false
        return level === 'read' ? true : have === 'write'
      }

      const have = user.permissions?.[module]
      if (!have) return false
      return level === 'read' ? true : have === 'write'
    },
    [user, currentRole],
  )
  return { can, role: currentRole, activeRole: currentRole }
}
