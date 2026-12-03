import { useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'

/** `can('students')` = may view; `can('students', 'write')` = may change. Super admins can do everything. */
export function usePermissions() {
  const { user, activeRole } = useAuth()
  const currentRole = activeRole || user?.activeRole || user?.role

  const can = useCallback(
    (module, level = 'read') => {
      if (!user) return false

      // When acting as super_admin, full access to administrative modules
      if (currentRole === 'super_admin') {
        return true
      }

      // When acting as course_manager, strictly allow courses & dashboard only (separation of concerns)
      if (currentRole === 'course_manager') {
        if (module === 'courses' || module === 'dashboard') return true
        return false
      }

      // When acting as assessment_manager, strictly allow question_papers & dashboard only
      if (currentRole === 'assessment_manager') {
        if (module === 'question_papers' || module === 'dashboard') return true
        return false
      }

      const have = user.permissions?.[module]
      if (!have) return false
      return level === 'read' ? true : have === 'write'
    },
    [user, currentRole],
  )
  return { can, role: currentRole, activeRole: currentRole }
}
