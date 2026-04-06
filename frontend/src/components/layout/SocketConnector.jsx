import React, { useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import socketService from '../../services/socketService';

/**
 * SocketConnector — establishes a WebSocket connection when the user is authenticated.
 * Listens for 'new_alert' events and displays toast notifications.
 */
const SocketConnector = ({ children }) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    // Connect to WebSocket only when user is authenticated
    const token = localStorage.getItem('auth_token');
    
    if (user && token) {
      console.log('Establishing WebSocket connection...');
      socketService.connect(token);

      // Listen for new alerts
      socketService.on('new_alert', (alert) => {
        console.log('Real-time alert received:', alert);
        
        const typeMap = {
          HIGH: 'error',
          MEDIUM: 'warning',
          LOW: 'info',
        };

        showToast(alert.message, typeMap[alert.severity] || 'info', 5000);
      });
    }

    // Cleanup on unmount or user change
    return () => {
      socketService.off('new_alert');
      // socketService.disconnect(); // We might want to keep the connection alive while user is logged in
    };
  }, [user, showToast]);

  return <>{children}</>;
};

export default SocketConnector;
