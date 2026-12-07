import { useAuth } from '../context/AuthContext'
import AccessDenied from '../pages/AccessDenied'

export default function PermissionRoute({
  permission,
  children,
}) {
  const { hasPermission } = useAuth()

  if (!permission || !hasPermission(permission)) {
    return <AccessDenied />
  }

  return children
}