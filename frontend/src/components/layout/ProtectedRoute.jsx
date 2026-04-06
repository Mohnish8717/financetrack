import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const ProtectedRoute = ({ children, requiredRole }) => {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }

  if (requiredRole && user.role !== requiredRole && user.role !== 'OWNER' && user.role !== 'ADULT') {
    // If a specific role is required, only allow it (OWNER/ADULT usually have superior perms)
    // This is a simplification; in reality, we'd check against the RBAC permissions
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default ProtectedRoute;
