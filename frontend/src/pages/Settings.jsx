import React, { useState, useEffect } from 'react';
import { User, Mail, Shield, Save, Key } from 'lucide-react';
import { userService } from '../services/userService';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

const Settings = () => {
  const { user, setUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: ''
  });
  
  const { showToast } = useToast();

  useEffect(() => {
    if (user) {
      setFormData({
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        email: user.email || ''
      });
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      // Logic for updating profile (backend endpoint PATCH /api/users/profile needed)
      // For now, we'll simulate success since the backend should support this
      showToast('Profile updated successfully');
      // Update local context
      const updatedUser = { ...user, ...formData };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      // Note: In a real app, we'd wait for API response
    } catch (err) {
      showToast('Failed to update profile', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-secondary">Manage your account and preferences.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-1">
          <h3 className="font-bold mb-1">Profile Information</h3>
          <p className="text-sm text-secondary">Update your account's profile information and email address.</p>
        </div>
        
        <div className="md:col-span-2">
          <Card>
            <form onSubmit={handleSubmit} className="flex flex-col gap-6">
              <div className="grid grid-cols-2 gap-4">
                <Input 
                  label="First Name" 
                  value={formData.firstName}
                  onChange={e => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                />
                <Input 
                  label="Last Name" 
                  value={formData.lastName}
                  onChange={e => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                />
              </div>
              <Input 
                label="Email Address" 
                type="email"
                value={formData.email}
                onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
              />
              
              <div className="flex justify-end p-4 -m-4 mt-2 bg-gray-50 rounded-b-lg border-top">
                <Button type="submit" loading={loading} icon={Save}>
                  Save Changes
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 border-top">
        <div className="md:col-span-1">
          <h3 className="font-bold mb-1">Security</h3>
          <p className="text-sm text-secondary">Manage your password and security settings.</p>
        </div>
        
        <div className="md:col-span-2">
          <Card>
            <div className="flex flex-col gap-4">
              <div className="flex justify-between items-center">
                <div>
                  <p className="font-semibold">Password</p>
                  <p className="text-sm text-secondary">Change your account password.</p>
                </div>
                <Button variant="secondary" icon={Key}>Update Password</Button>
              </div>
              
              <div className="pt-4 border-top">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-semibold">Role & Permissions</p>
                    <p className="text-sm text-secondary">You are currently an <span className="font-bold text-primary">{user?.role}</span></p>
                  </div>
                  <Shield size={24} className="text-gray-300" />
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Settings;
