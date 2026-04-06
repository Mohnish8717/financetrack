import React, { useState, useEffect, useCallback, useRef } from 'react';
import { UserPlus, Shield, User, Mail, LogOut, Crown } from 'lucide-react';
import { userService } from '../services/userService';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import Input from '../components/common/Input';
import PageHeader from '../components/layout/PageHeader';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

const ROLE_META = {
  OWNER: { label: 'Owner', style: 'bg-primary/10 text-primary border-primary/20' },
  ADULT: { label: 'Adult', style: 'bg-success/10 text-success border-success/20' },
  LIMITED: { label: 'Limited', style: 'bg-warning/10 text-warning border-warning/20' },
  VIEWER: { label: 'Observer', style: 'bg-surface-highest text-on-surface-variant border-white/5' },
  GUEST: { label: 'Guest', style: 'bg-surface-highest text-on-surface-variant border-white/5' },
};

const Family = () => {
  const { user: currentUser, acceptInvitation, withdrawFromFamily } = useAuth();
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isWithdrawConfirmOpen, setIsWithdrawConfirmOpen] = useState(false);
  const { showToast } = useToast();

  const fetchMembersAndInvites = useCallback(async () => {
    setLoading(true);
    try {
      const [membersData, invitesData] = await Promise.all([
        userService.getFamilyMembers(),
        userService.getInvitations()
      ]);
      setMembers(membersData);
      setInvitations(invitesData);
    } catch (err) {
      // For users without a family yet, just show empty
      setMembers([]);
      setInvitations([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembersAndInvites();
  }, [fetchMembersAndInvites]);

  const handleInvite = async (formData) => {
    try {
      await userService.inviteMember(formData);
      showToast('Invitation sent successfully');
      setIsInviteModalOpen(false);
      fetchMembersAndInvites();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to send invitation', 'error');
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      await userService.updateRole(userId, newRole);
      showToast('Role updated successfully');
      fetchMembersAndInvites();
    } catch (err) {
      showToast('Failed to update role', 'error');
    }
  };

  const handleAcceptInvite = async (token) => {
    try {
      await acceptInvitation(token);
      showToast('Validation successful! Authorized for new vault.', 'success');
      fetchMembersAndInvites();
    } catch (err) {
      showToast('Failed to accept invitation', 'error');
    }
  };

  const handleRejectInvite = async (id) => {
    try {
      await userService.rejectInvitation(id);
      showToast('Authorization request rejected.', 'info');
      fetchMembersAndInvites();
    } catch (err) {
      showToast('Failed to reject invitation', 'error');
    }
  };

  const handleWithdraw = async () => {
    try {
      await withdrawFromFamily();
      showToast('You have successfully withdrawn from the family vault.', 'info');
      setIsWithdrawConfirmOpen(false);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to withdraw from family', 'error');
    }
  };

  const isOwnerOrAdult = currentUser?.role === 'OWNER' || currentUser?.role === 'ADULT';
  const isOwner = currentUser?.role === 'OWNER';
  const isInFamily = !!currentUser?.familyId;

  // Viewer-only view: show owner info + withdraw option
  if (currentUser?.role === 'VIEWER' || currentUser?.role === 'LIMITED' || currentUser?.role === 'GUEST') {
    const owner = members.find(m => m.role === 'OWNER');
    return (
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Vault Access"
          subtitle="Your current vault connection and access information."
          actions={
            isInFamily && (
              <Button variant="danger" icon={LogOut} onClick={() => setIsWithdrawConfirmOpen(true)}>
                Withdraw from Family
              </Button>
            )
          }
        />

        {invitations.length > 0 && (
          <div>
            <h3 className="text-sm font-black text-on-surface-variant uppercase tracking-widest mb-4">Pending Authorizations (Incoming)</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {invitations.map(invite => (
                <Card key={invite.id} className="flex justify-between items-center bg-primary/10 border-primary/20">
                  <div>
                    <h4 className="font-bold text-primary">Vault Auth Request</h4>
                    <p className="text-[10px] text-on-surface-variant uppercase tracking-tighter mt-1">
                      Requester: <span className="text-on-surface font-black">{invite.inviterFirstName} {invite.inviterLastName}</span>
                    </p>
                    <p className="text-xs text-on-surface-variant mt-0.5">Requested level: {invite.role}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button variant="secondary" onClick={() => handleRejectInvite(invite.id)}>Reject</Button>
                    <Button variant="primary" onClick={() => handleAcceptInvite(invite.token)}>Accept Auth</Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {isInFamily && (
          <Card className="flex flex-col gap-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
              <Crown size={100} />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-60 mb-1">Your Current Vault</p>
              <h2 className="text-2xl font-black text-on-surface">Family Vault Connection</h2>
            </div>
            {owner ? (
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 bg-primary/10 text-primary rounded-2xl flex items-center justify-center shrink-0 border border-primary/20">
                  <Crown size={24} />
                </div>
                <div>
                  <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest opacity-60">Vault Owner</p>
                  <p className="text-lg font-black text-on-surface">{owner.firstName} {owner.lastName}</p>
                  <p className="text-xs text-on-surface-variant flex items-center gap-1 mt-0.5">
                    <Mail size={10} className="opacity-40" /> {owner.email}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-on-surface-variant">Loading vault information...</p>
            )}
            <div className="pt-4 border-t border-white/5">
              <p className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest opacity-40">
                Your access level: <span className="text-primary">{currentUser?.role}</span>
              </p>
            </div>
          </Card>
        )}

        {/* Withdraw Confirm Modal */}
        <WithdrawConfirmModal
          isOpen={isWithdrawConfirmOpen}
          onClose={() => setIsWithdrawConfirmOpen(false)}
          onConfirm={handleWithdraw}
        />
      </div>
    );
  }

  // Owner / Adult view
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Vault Entities"
        subtitle="Authorized personnel and access level management."
        actions={
          <div className="flex gap-3">
            {!isOwner && isInFamily && (
              <Button variant="danger" icon={LogOut} onClick={() => setIsWithdrawConfirmOpen(true)}>
                Withdraw
              </Button>
            )}
            {isOwnerOrAdult && (
              <Button icon={UserPlus} onClick={() => setIsInviteModalOpen(true)}>
                Authorize Entity
              </Button>
            )}
          </div>
        }
      />

      {invitations.length > 0 && (
        <div className="mb-4">
          <h3 className="text-sm font-black text-on-surface-variant uppercase tracking-widest mb-4">Pending Authorizations (Incoming)</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {invitations.map(invite => (
              <Card key={invite.id} className="flex justify-between items-center bg-primary/10 border-primary/20">
                <div>
                  <h4 className="font-bold text-primary">Vault Auth Request</h4>
                  <p className="text-[10px] text-on-surface-variant uppercase tracking-tighter mt-1">
                    Requester: <span className="text-on-surface font-black">{invite.inviterFirstName} {invite.inviterLastName}</span>
                  </p>
                  <p className="text-xs text-on-surface-variant mt-0.5 whitespace-nowrap">Requested level: {invite.role}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button variant="secondary" onClick={() => handleRejectInvite(invite.id)}>Reject</Button>
                  <Button variant="primary" onClick={() => handleAcceptInvite(invite.token)}>Accept Auth</Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {loading ? (
          <div className="p-20 text-center text-on-surface-variant animate-pulse font-bold tracking-widest uppercase lg:col-span-2">Syncing Entities...</div>
        ) : members.length === 0 ? (
          <div className="p-20 text-center bg-white/5 rounded-3xl border border-dashed border-white/10 lg:col-span-2">
            <User size={64} className="mx-auto mb-6 text-on-surface-variant opacity-20" />
            <h3 className="text-2xl font-black text-on-surface">No entities detected</h3>
            <p className="text-on-surface-variant font-medium">Initialize your vault by authorizing family members.</p>
          </div>
        ) : (
          members.map(member => {
            const roleMeta = ROLE_META[member.role] || ROLE_META.GUEST;
            return (
              <Card key={member.id} className="flex gap-6 items-center group relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">
                  <Shield size={80} />
                </div>
                <div className="w-16 h-16 bg-surface-highest text-primary rounded-2xl flex items-center justify-center shrink-0 border border-white/5 shadow-lg relative z-10 group-hover:scale-105 transition-transform">
                  {member.role === 'OWNER' ? <Crown size={28} /> : <User size={32} />}
                </div>
                <div className="flex-1 relative z-10">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-xl font-black text-on-surface tracking-tight">{member.firstName} {member.lastName}</h3>
                      <p className="text-xs text-on-surface-variant font-medium flex items-center gap-2 mt-0.5">
                        <Mail size={12} className="opacity-40" /> {member.email}
                      </p>
                    </div>
                    <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border ${roleMeta.style}`}>
                      {roleMeta.label}
                    </div>
                  </div>

                  {isOwnerOrAdult && member.id !== currentUser.id && member.role !== 'OWNER' && (
                    <div className="mt-6 pt-6 border-t border-white/5 flex flex-col gap-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant opacity-40">Permission Protocol</label>
                      <select
                        className="input py-2 text-xs w-full sm:w-auto"
                        value={member.role}
                        onChange={(e) => handleRoleChange(member.id, e.target.value)}
                      >
                        <option value="ADULT">Adult Privilege</option>
                        <option value="LIMITED">Limited Access</option>
                        <option value="VIEWER">Observer Mode</option>
                        <option value="GUEST">Guest Access</option>
                      </select>
                    </div>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>

      <InviteModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        onInvite={handleInvite}
      />

      <WithdrawConfirmModal
        isOpen={isWithdrawConfirmOpen}
        onClose={() => setIsWithdrawConfirmOpen(false)}
        onConfirm={handleWithdraw}
      />
    </div>
  );
};

const WithdrawConfirmModal = ({ isOpen, onClose, onConfirm }) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title="Withdraw from Family Vault"
    footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={onConfirm}>Confirm Withdrawal</Button>
      </>
    }
  >
    <div className="flex flex-col gap-4">
      <p className="text-on-surface-variant">
        Are you sure you want to leave this family vault? You will lose access to all shared data and expenses.
      </p>
      <p className="text-xs text-danger/80 font-bold uppercase tracking-wider">This action cannot be undone without a new invitation.</p>
    </div>
  </Modal>
);

const InviteModal = ({ isOpen, onClose, onInvite }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  const [formData, setFormData] = useState({
    email: '',
    role: 'VIEWER'
  });

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      setSearchResults([]);
      setShowDropdown(false);
      setFormData({ email: '', role: 'VIEWER' });
    }
  }, [isOpen]);

  useEffect(() => {
    if (!searchQuery || searchQuery.length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const results = await userService.searchUsers(searchQuery);
        setSearchResults(results);
        setShowDropdown(results.length > 0);
      } catch (err) {
        console.error('Search failed', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.email) return;
    onInvite(formData);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Authorize New Entity"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Discard</Button>
          <Button onClick={handleSubmit} disabled={!formData.email}>Initialize Auth</Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Search field with autocomplete */}
        <div className="flex flex-col gap-2" ref={dropdownRef} style={{ position: 'relative', zIndex: 10 }}>
          <Input
            label="Search Entity (Name or Email)"
            type="text"
            required
            placeholder="Type identifier..."
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value);
              setFormData(prev => ({ ...prev, email: e.target.value }));
            }}
            onFocus={() => searchResults.length > 0 && setShowDropdown(true)}
          />
          {isSearching && (
            <div className="absolute top-[72px] right-4 text-xs text-on-surface-variant animate-pulse">Syncing...</div>
          )}
          {showDropdown && (
            <div
              className="bg-surface-higher border border-white/10 rounded-lg shadow-2xl max-h-48 overflow-y-auto"
              style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 9999 }}
            >
              {searchResults.map(user => (
                <div
                  key={user.id}
                  className="px-4 py-3 hover:bg-white/5 cursor-pointer border-b border-white/5 last:border-0"
                  onMouseDown={(e) => {
                    e.preventDefault(); // prevent blur before click
                    setFormData(prev => ({ ...prev, email: user.email }));
                    setSearchQuery(`${user.firstName} ${user.lastName} <${user.email}>`);
                    setShowDropdown(false);
                  }}
                >
                  <div className="font-bold text-on-surface">{user.firstName} {user.lastName}</div>
                  <div className="text-xs text-on-surface-variant flex items-center gap-1 mt-1">
                    <Mail size={10} /> {user.email}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">Default Protocol</label>
          <select
            className="input"
            value={formData.role}
            onChange={e => setFormData(prev => ({ ...prev, role: e.target.value }))}
          >
            <option value="ADULT">Adult Privilege (Full Synthesis)</option>
            <option value="LIMITED">Limited Access (Restricted Ops)</option>
            <option value="VIEWER">Observer Mode (Read-Only Heuristics)</option>
          </select>
        </div>
      </form>
    </Modal>
  );
};

export default Family;
