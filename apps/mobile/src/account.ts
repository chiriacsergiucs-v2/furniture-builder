// ADR-326: the account remembered on this phone (ADR-134), so it shows at once with no request. No network here.
import type { AccountUser } from '@furniture-builder/core/account';
import { isObj } from '@furniture-builder/core/guards';
import { useState } from 'react';
import { phone } from './device';

const KEY = 'account';

function remembered(): AccountUser | null {
  try {
    const value: unknown = JSON.parse(phone.setting(KEY) ?? 'null');
    return isObj(value) && typeof value.id === 'string' && typeof value.email === 'string'
      ? (value as unknown as AccountUser)
      : null;
  } catch {
    return null;
  }
}

export function useAccount(): [AccountUser | null, (user: AccountUser | null) => void] {
  const [user, setUser] = useState(remembered);
  return [
    user,
    (next) => {
      phone.saveSetting(KEY, next && JSON.stringify(next));
      setUser(next);
    },
  ];
}
