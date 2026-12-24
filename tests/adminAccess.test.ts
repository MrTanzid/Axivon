import { beforeEach, describe, expect, it } from 'vitest';
import { resetDatabaseForTests } from '../src/data/storage';
import { setSupabaseDisabledForTests } from '../src/data/supabaseClient';
import { signUpUser } from '../src/data/authData';
import { createAccount } from '../src/data/accountData';
import {
  ADMIN_EMAIL,
  deleteUserWorkspaceByAdmin,
  isAdminEmail,
  listAllUsersForAdmin,
  setUserPlanByAdmin,
  setUserSuspendedByAdmin,
  updateUserProfileByAdmin,
} from '../src/data/adminData';

describe('Admin access control and user management', () => {
  beforeEach(() => {
    resetDatabaseForTests();
    setSupabaseDisabledForTests(true);
  });

  it('recognizes only admin@axivon.cfd as admin', () => {
    expect(isAdminEmail(ADMIN_EMAIL)).toBe(true);
    expect(isAdminEmail('  Admin@Axivon.CFD ')).toBe(true);
    expect(isAdminEmail('user@axivon.cfd')).toBe(false);
    expect(isAdminEmail('admin@other.com')).toBe(false);
    expect(isAdminEmail(null)).toBe(false);
  });

  it('blocks non-admin callers from all admin operations', async () => {
    const regular = signUpUser('trader@example.com', 'password123');
    await expect(listAllUsersForAdmin(regular.user.email)).rejects.toThrow(/Unauthorized/);
    await expect(setUserSuspendedByAdmin(regular.user.email, regular.user.id, true)).rejects.toThrow(/Unauthorized/);
    await expect(setUserPlanByAdmin(regular.user.email, regular.user.id, 'pro', 'monthly', 30)).rejects.toThrow(/Unauthorized/);
    await expect(
      updateUserProfileByAdmin(regular.user.email, regular.user.id, {
        displayName: 'Hack',
        timezone: 'UTC',
      })
    ).rejects.toThrow(/Unauthorized/);
    await expect(
      deleteUserWorkspaceByAdmin(regular.user.email, regular.user.id, regular.user.email)
    ).rejects.toThrow(/Unauthorized/);
  });

  it('allows admin@axivon.cfd to list, suspend, edit, and delete non-admin workspaces', async () => {
    const admin = signUpUser(ADMIN_EMAIL, 'password123');
    const trader = signUpUser('trader@example.com', 'password123');
    createAccount(trader.user.id, {
      name: 'Live Account',
      accountType: 'personal',
      startingBalance: 5000,
      currency: 'USD',
      timezone: 'UTC',
      colorKey: 'emerald',
    });

    const users = await listAllUsersForAdmin(admin.user.email);
    expect(users).toHaveLength(2);
    const traderRow = users.find((u) => u.email === 'trader@example.com');
    expect(traderRow?.accountCount).toBe(1);

    await setUserPlanByAdmin(admin.user.email, trader.user.id, 'pro', 'monthly', 30);
    const afterPro = await listAllUsersForAdmin(admin.user.email);
    const proRow = afterPro.find((u) => u.id === trader.user.id);
    expect(proRow?.effectivePlan).toBe('pro');
    expect(proRow?.planInterval).toBe('monthly');
    expect(proRow?.planExpiresAt).toBeTruthy();

    await setUserPlanByAdmin(admin.user.email, trader.user.id, 'pro', 'yearly', null);
    const afterLifetime = await listAllUsersForAdmin(admin.user.email);
    const lifetimeRow = afterLifetime.find((u) => u.id === trader.user.id);
    expect(lifetimeRow?.effectivePlan).toBe('pro');
    expect(lifetimeRow?.planExpiresAt).toBeNull();

    await setUserPlanByAdmin(admin.user.email, trader.user.id, 'free', null, null);
    const afterFree = await listAllUsersForAdmin(admin.user.email);
    expect(afterFree.find((u) => u.id === trader.user.id)?.effectivePlan).toBe('free');

    await setUserSuspendedByAdmin(admin.user.email, trader.user.id, true);
    const afterSuspend = await listAllUsersForAdmin(admin.user.email);
    expect(afterSuspend.find((u) => u.id === trader.user.id)?.isSuspended).toBe(true);

    await updateUserProfileByAdmin(admin.user.email, trader.user.id, {
      displayName: 'Pro Trader',
      timezone: 'Europe/London',
    });
    const afterEdit = await listAllUsersForAdmin(admin.user.email);
    expect(afterEdit.find((u) => u.id === trader.user.id)?.displayName).toBe('Pro Trader');

    await expect(
      deleteUserWorkspaceByAdmin(admin.user.email, admin.user.id, admin.user.email)
    ).rejects.toThrow(/Cannot delete/);

    await deleteUserWorkspaceByAdmin(admin.user.email, trader.user.id, trader.user.email);
    const afterDelete = await listAllUsersForAdmin(admin.user.email);
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0].email).toBe(ADMIN_EMAIL);
  });
});
